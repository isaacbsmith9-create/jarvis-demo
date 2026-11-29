/**
 * Underground organizations — Alpha 0.3.
 *
 * An abstract, fictional strategy layer. Organizations hold shares of each
 * district's turf, run operations with their members, deal with each other
 * (truces, alliances, open conflict), face story situations and a slowly
 * building law-enforcement case. All money flows through the shared ledger.
 * Nothing here describes real-world methods: operations are named outcomes
 * with odds, costs and consequences.
 */
import { DISTRICTS, DISTRICT_ORDER } from '../../data/cities/miami';
import { FIRST_NAMES, isFemaleName, LAST_NAMES } from '../../data/employees/names';
import type { CaptivePersonality, DistrictId, Executive, GameState, SceneArt, OpKind, Operation, Organization, OrgMember, Rival, Situation } from '../../types/core';
import { rivalValuation } from '../competitors/investments';
import { clamp, dollars, money, pct } from '../../utils/format';
import { chance, gaussian, nextRandom, pick, randInt, randRange } from '../../utils/rng';
import { playerCompanies } from '../companies/companies';
import { companyDistricts } from '../companies/units';
import { addNews } from '../events/news';
import { balance, orgAccount, PLAYER, transfer, WORLD } from '../finance/ledger';
import { fail, ok, type ActionResult } from '../result';

/* ------------------------------------------------------------------ */
/* Static data                                                         */
/* ------------------------------------------------------------------ */

type NpcDef = Pick<Organization, 'id' | 'name' | 'leader' | 'influence' | 'heat' | 'posture' | 'description'> & { turf: Partial<Record<DistrictId, number>>; aggression: number };

export const NPC_ORGS: NpcDef[] = [
  { id: 'ceiba', name: 'The Ceiba Syndicate', leader: 'Esteban "Viejo" Marquez', influence: 62, heat: 30, posture: 'active', aggression: 0.35, turf: { littlehavana: 40, downtown: 25 }, description: 'Old, disciplined and patient. Controls much of the west side.' },
  { id: 'tidebreakers', name: 'Tidebreakers', leader: 'Reina Castellanos', influence: 48, heat: 41, posture: 'active', aggression: 0.6, turf: { southbeach: 40, waterfront: 30 }, description: 'A flashy, fast-growing outfit that runs the beach after dark.' },
  { id: 'northside', name: 'Northside Collective', leader: 'Unknown', influence: 35, heat: 22, posture: 'low', aggression: 0.2, turf: { wynwood: 35, brickell: 10 }, description: 'Loose network with ties to the warehouse district. Little is known about its leadership.' },
];

/** Weekly take at 100% control of a district (dollars). */
export const DISTRICT_WEALTH: Record<DistrictId, number> = {
  littlehavana: 16000,
  downtown: 24000,
  wynwood: 18000,
  brickell: 30000,
  southbeach: 34000,
  waterfront: 26000,
};

export interface OpDef {
  kind: OpKind;
  name: string;
  description: string;
  target: 'own-district' | 'any-district' | 'org-district' | 'rival-company' | 'org' | null;
  crewMin: number;
  crewMax: number;
  days: number;
  difficulty: number;
}

export const OPS: Record<OpKind, OpDef> = {
  expand: { kind: 'expand', name: 'Expand influence', description: 'Build presence in a district and take a larger share of its turf.', target: 'any-district', crewMin: 1, crewMax: 3, days: 5, difficulty: 0.05 },
  collect: { kind: 'collect', name: 'Collect from turf', description: 'Gather what your turf in a district has built up since the last collection (full value after two weeks).', target: 'own-district', crewMin: 1, crewMax: 2, days: 3, difficulty: 0 },
  recruit: { kind: 'recruit', name: 'Recruit', description: 'Bring a new associate into the organization.', target: null, crewMin: 1, crewMax: 1, days: 4, difficulty: 0 },
  legal: { kind: 'legal', name: 'Retain lawyers', description: 'Expensive, but cools heat and sets back the case against you.', target: null, crewMin: 1, crewMax: 1, days: 6, difficulty: -0.25 },
  turf: { kind: 'turf', name: 'Move against a rival', description: "Push a rival organization out of part of a district you both hold. Starts open conflict with them.", target: 'org-district', crewMin: 2, crewMax: 4, days: 6, difficulty: 0.15 },
  sabotage: { kind: 'sabotage', name: 'Disrupt a competitor', description: 'Cause problems for a legitimate rival company. If it traces back to you, your public reputation suffers.', target: 'rival-company', crewMin: 1, crewMax: 2, days: 4, difficulty: 0.15 },
  abduct: { kind: 'abduct', name: 'Grab a rival lieutenant', description: "Take one of a rival organization's senior people and hold them as leverage: ransom, turf, or a new recruit. Starts open conflict.", target: 'org', crewMin: 2, crewMax: 4, days: 5, difficulty: 0.2 },
  abduct_ceo: { kind: 'abduct_ceo', name: 'Grab a business rival', description: "Take the CEO of a legitimate competitor. Force a stake, make them back off your markets, or ransom them. High heat: rich people going missing makes the news.", target: 'rival-company', crewMin: 2, crewMax: 3, days: 5, difficulty: 0.2 },
  abduct_boss: { kind: 'abduct_boss', name: 'Grab the rival boss', description: 'The hardest job in Miami. Needs influence 60+ and your best people. Success can end a rival organization.', target: 'org', crewMin: 3, crewMax: 5, days: 8, difficulty: 0.35 },
  clean: { kind: 'clean', name: 'Move funds through a front', description: 'Bring treasury money to your personal cash through your legitimate businesses, with far less heat than a direct transfer.', target: null, crewMin: 1, crewMax: 1, days: 7, difficulty: 0 },
};

export const OP_ORDER: OpKind[] = ['expand', 'collect', 'recruit', 'turf', 'abduct', 'abduct_ceo', 'abduct_boss', 'sabotage', 'clean', 'legal'];

/* ------------------------------------------------------------------ */
/* Setup                                                               */
/* ------------------------------------------------------------------ */

function blankOrgFields(): Pick<Organization, 'pacts' | 'operations' | 'situations' | 'investigation' | 'lastCollect' | 'relations' | 'frontCompanyIds'> {
  return { pacts: {}, operations: [], situations: [], investigation: 0, lastCollect: {}, relations: {}, frontCompanyIds: [] };
}

export function emptyTerritory(): Record<DistrictId, Record<string, number>> {
  const t = {} as Record<DistrictId, Record<string, number>>;
  for (const d of DISTRICT_ORDER) t[d] = {};
  return t;
}

export function createNpcOrganizations(state: GameState, excludeName?: string): Record<string, Organization> {
  const out: Record<string, Organization> = {};
  for (const def of NPC_ORGS) {
    if (excludeName && def.name === excludeName) continue;
    const members: OrgMember[] = Array.from({ length: 4 + Math.floor(nextRandom(state) * 5) }, (_, i) => ({
      id: `${def.id}-m${i}`,
      name: `${pick(state, FIRST_NAMES)} ${pick(state, LAST_NAMES)}`,
      rank: (i === 0 ? 'underboss' : i < 3 ? 'lieutenant' : 'associate') as OrgMember['rank'],
      loyalty: 50 + Math.floor(nextRandom(state) * 40),
      skill: 30 + Math.floor(nextRandom(state) * 50),
      weeklyCut: 0,
    }));
    const { turf, aggression: _a, ...rest } = def;
    void _a;
    out[def.id] = { ...rest, controlledBy: 'npc', members, territory: Object.keys(turf) as DistrictId[], ...blankOrgFields() };
    for (const [d, share] of Object.entries(turf) as [DistrictId, number][]) state.territory[d][def.id] = share;
  }
  return out;
}

export function playerOrganization(state: GameState): Organization | null {
  return Object.values(state.organizations).find((o) => o.controlledBy === 'player') ?? null;
}

export function shareOf(state: GameState, orgId: string, d: DistrictId): number {
  return state.territory[d]?.[orgId] ?? 0;
}

export function unclaimed(state: GameState, d: DistrictId): number {
  return Math.max(0, 100 - Object.values(state.territory[d]).reduce((s, v) => s + v, 0));
}

function setShare(state: GameState, orgId: string, d: DistrictId, v: number): void {
  const t = state.territory[d];
  t[orgId] = clamp(Math.round(v * 10) / 10, 0, 100);
  if (t[orgId] <= 0) delete t[orgId];
}

/** Move share from one holder (or unclaimed) to another. Returns the amount moved. */
function moveShare(state: GameState, d: DistrictId, to: string, from: string | null, amount: number): number {
  const available = from === null ? unclaimed(state, d) : shareOf(state, from, d);
  const moved = Math.max(0, Math.min(amount, available));
  if (from !== null) setShare(state, from, d, shareOf(state, from, d) - moved);
  setShare(state, to, d, shareOf(state, to, d) + moved);
  return moved;
}

function refreshTerritoryList(state: GameState, o: Organization): void {
  o.territory = DISTRICT_ORDER.filter((d) => shareOf(state, o.id, d) >= 10);
}

export function totalTurf(state: GameState, orgId: string): number {
  return DISTRICT_ORDER.reduce((s, d) => s + shareOf(state, orgId, d), 0);
}

/* ------------------------------------------------------------------ */
/* Economics                                                           */
/* ------------------------------------------------------------------ */

/** Estimated weekly income from turf (passive), before member cuts. */
export function weeklyOrgIncome(state: GameState, o: Organization): number {
  let s = 0;
  for (const d of DISTRICT_ORDER) s += (shareOf(state, o.id, d) / 100) * DISTRICT_WEALTH[d] * 0.6;
  s += o.members.length * 120;
  return dollars(s * (o.posture === 'low' ? 0.35 : 1));
}

export function weeklyOrgUpkeep(o: Organization): number {
  return o.members.reduce((s, m) => s + m.weeklyCut, 0) + (o.controlledBy === 'player' ? hideoutStats(o).upkeep : 0);
}

export function relationOf(o: Organization, otherId: string): number {
  return o.relations[otherId] ?? 0;
}

export function atWar(o: Organization, otherId: string): boolean {
  return relationOf(o, otherId) <= -50 && !o.pacts[otherId];
}

function changeRelation(state: GameState, player: Organization, npcId: string, delta: number): void {
  player.relations[npcId] = clamp(relationOf(player, npcId) + delta, -100, 100);
  const npc = state.organizations[npcId];
  if (npc) npc.relations[player.id] = player.relations[npcId];
  if (player.pacts[npcId] === 'alliance' && player.relations[npcId] < 20) {
    delete player.pacts[npcId];
    addNews(state, 'underworld', 'negative', `Alliance with ${npc?.name ?? 'a rival'} collapses`, 'Relations soured too far for the alliance to hold.');
  }
  if (player.pacts[npcId] === 'truce' && player.relations[npcId] < -30) {
    delete player.pacts[npcId];
    addNews(state, 'underworld', 'negative', `Truce with ${npc?.name ?? 'a rival'} is over`, 'They no longer consider themselves bound by it.');
  }
}

/* ------------------------------------------------------------------ */
/* Operations                                                          */
/* ------------------------------------------------------------------ */

export interface OpPlan {
  kind: OpKind;
  crew: string[];
  district?: DistrictId | null;
  targetOrgId?: string | null;
  targetRivalId?: string | null;
}

export function busyMembers(o: Organization): Set<string> {
  return new Set(o.operations.flatMap((op) => op.crew));
}

function frontCapacity(state: GameState): number {
  let s = 0;
  for (const c of playerCompanies(state)) s += c.history.slice(-30).reduce((a, d) => a + d.revenue, 0) * 0.25;
  return Math.round(s);
}

export function opCost(state: GameState, o: Organization, plan: OpPlan): number {
  const d = plan.district ?? null;
  switch (plan.kind) {
    case 'expand':
      return dollars(6000 + 150 * (d ? shareOf(state, o.id, d) : 0));
    case 'collect':
      return dollars(500);
    case 'recruit':
      return dollars(5000);
    case 'legal':
      return dollars(12000 + Math.round(o.heat) * 400);
    case 'turf':
      return dollars(9000);
    case 'sabotage':
      return dollars(7000);
    case 'clean':
      return dollars(2000);
    case 'abduct':
      return dollars(11000);
    case 'abduct_ceo':
      return dollars(14000);
    case 'abduct_boss':
      return dollars(40000);
  }
}

/** Expected value of a collection right now (dollars, as cents). */
export function collectYield(state: GameState, o: Organization, d: DistrictId): number {
  const last = o.lastCollect[d] ?? state.day - 30;
  const days = Math.min(30, Math.max(0, state.day - last));
  return dollars((shareOf(state, o.id, d) / 100) * DISTRICT_WEALTH[d] * Math.min(1, days / 14) * 1.5);
}

export interface OpQuote {
  cost: number;
  chance: number;
  days: number;
  errors: string[];
  preview: string;
}

export function quoteOperation(state: GameState, o: Organization, plan: OpPlan): OpQuote {
  const def = OPS[plan.kind];
  const errors: string[] = [];
  const busy = busyMembers(o);
  const crew = plan.crew.map((id) => o.members.find((m) => m.id === id)).filter((m): m is OrgMember => !!m);
  if (crew.length < def.crewMin) errors.push(`Assign at least ${def.crewMin} member${def.crewMin > 1 ? 's' : ''}.`);
  if (crew.length > def.crewMax) errors.push(`At most ${def.crewMax} members on this.`);
  if (crew.some((m) => busy.has(m.id))) errors.push('Someone on the crew is already on another operation.');
  if (crew.some((m) => m.rank === 'boss')) errors.push('You run the organization; send your people.');
  const d = plan.district ?? null;
  let difficulty = def.difficulty;
  let preview = '';
  if (def.target === 'any-district' || def.target === 'own-district' || def.target === 'org-district') {
    if (!d) errors.push('Choose a district.');
  }
  if (d && def.target === 'own-district' && shareOf(state, o.id, d) <= 0) errors.push(`You hold no turf in ${DISTRICTS[d].name}.`);
  if (plan.kind === 'expand' && d) {
    const others = Object.entries(state.territory[d]).filter(([id]) => id !== o.id);
    const strongest = Math.max(0, ...others.map(([, v]) => v));
    difficulty += strongest / 300 + shareOf(state, o.id, d) / 250;
    if (unclaimed(state, d) < 5 && !others.length) errors.push('There is nothing left to take there.');
    preview = unclaimed(state, d) >= 8 ? `Claims open turf in ${DISTRICTS[d].name}.` : `Little open turf left: success takes share from the strongest group there and angers them.`;
  }
  if (plan.kind === 'collect' && d) preview = `About ${money(collectYield(state, o, d))} is waiting in ${DISTRICTS[d].name}.`;
  if (plan.kind === 'turf') {
    const t = plan.targetOrgId ? state.organizations[plan.targetOrgId] : null;
    if (!t) errors.push('Choose a rival organization.');
    else {
      if (d && shareOf(state, t.id, d) <= 0) errors.push(`${t.name} holds nothing in ${d ? DISTRICTS[d].name : 'that district'}.`);
      if (o.pacts[t.id] === 'alliance') errors.push(`${t.name} is your ally.`);
      difficulty += t.influence / 250;
      preview = `${t.name} will treat this as an act of war${o.pacts[t.id] ? ' and the pact ends' : ''}.`;
    }
  }
  if (plan.kind === 'abduct') {
    const t = plan.targetOrgId ? state.organizations[plan.targetOrgId] : null;
    if (!t) errors.push('Choose a rival organization.');
    else {
      if (o.pacts[t.id] === 'alliance') errors.push(`${t.name} is your ally.`);
      if (!t.members.some((m) => m.rank !== 'associate')) errors.push(`${t.name} has nobody senior left to take.`);
      if (o.situations.some((x) => x.kind === 'hostage_held' && x.orgId === t.id)) errors.push(`You are already holding someone from ${t.name}.`);
      if (heldCount(o) >= hideoutStats(o).capacity) errors.push(`Your hideout is full (${hideoutStats(o).capacity}). Upgrade it or deal with who you have.`);
      difficulty += t.influence / 250;
      preview = `On success you hold one of ${t.name}'s senior people and choose what to do with them. ${t.name} will treat it as war.`;
    }
  }
  if (plan.kind === 'abduct_ceo') {
    const r = plan.targetRivalId ? state.rivals[plan.targetRivalId] : null;
    if (!r || r.status !== 'active') errors.push('Choose an active competitor.');
    else {
      if (o.situations.some((x) => x.kind === 'ceo_held')) errors.push('You are already holding a CEO. One at a time.');
      if (heldCount(o) >= hideoutStats(o).capacity) errors.push(`Your hideout is full (${hideoutStats(o).capacity}).`);
      difficulty += r.reputation / 400;
      preview = `On success you hold ${r.ceo}, CEO of ${r.name}. Heat +10 and it makes the news.`;
    }
  }
  if (plan.kind === 'abduct_boss') {
    const t = plan.targetOrgId ? state.organizations[plan.targetOrgId] : null;
    if (o.influence < 60) errors.push(`You need influence 60+ (you have ${Math.round(o.influence)}).`);
    if (!t) errors.push('Choose a rival organization.');
    else {
      if (o.pacts[t.id] === 'alliance') errors.push(`${t.name} is your ally.`);
      if (o.situations.some((x) => x.kind === 'boss_held')) errors.push('You are already holding a boss.');
      if (heldCount(o) >= hideoutStats(o).capacity) errors.push(`Your hideout is full (${hideoutStats(o).capacity}).`);
      difficulty += t.influence / 200 - (o.intel?.[t.id] ? 0.2 : 0);
      if (o.intel?.[t.id]) preview = 'You have inside information: much better odds. ';
      preview += `On success you hold ${bossName(t)}. You can take over their turf, make them work for you, or exile them.`;
    }
  }
  if (plan.kind === 'sabotage') {
    const r = plan.targetRivalId ? state.rivals[plan.targetRivalId] : null;
    if (!r || r.status !== 'active') errors.push('Choose an active competitor.');
    else difficulty += r.reputation / 400;
  }
  if (plan.kind === 'clean') {
    const cap = frontCapacity(state);
    if (cap <= 0) errors.push('You need an operating legitimate business with recent revenue to act as a front.');
    preview = `Moves up to ${money(Math.min(cap, Math.max(0, balance(state, orgAccount(o.id)))))} (a quarter of your companies' last 30 days of revenue).`;
  }
  if (plan.kind === 'legal') preview = 'Cools heat by 15–25 and sets the case back by 15–25.';
  if (plan.kind === 'recruit') preview = 'A new associate joins on a $500 weekly cut.';
  const cost = opCost(state, o, plan);
  if (balance(state, orgAccount(o.id)) < cost) errors.push(`The treasury needs ${money(cost)}.`);
  const avgSkill = crew.length ? crew.reduce((s, m) => s + m.skill, 0) / crew.length : 0;
  const ally = d && Object.entries(o.pacts).some(([id, p]) => p === 'alliance' && shareOf(state, id, d) > 0) ? 0.08 : 0;
  const c = clamp(0.25 + (avgSkill / 100) * 0.5 + Math.max(0, crew.length - 1) * 0.05 + o.influence / 500 - o.heat / 300 - difficulty + ally, 0.08, 0.95);
  return { cost, chance: Math.round(c * 100) / 100, days: def.days, errors, preview };
}

export function launchOperation(state: GameState, plan: OpPlan): ActionResult {
  const o = playerOrganization(state);
  if (!o) return fail('You have no organization.');
  const q = quoteOperation(state, o, plan);
  if (q.errors.length) return fail(q.errors[0]);
  transfer(state, orgAccount(o.id), WORLD, q.cost, 'org_upkeep', `Operation: ${OPS[plan.kind].name}`);
  state.counters.op++;
  const op: Operation = {
    id: `op${state.counters.op}`,
    kind: plan.kind,
    crew: [...plan.crew],
    district: plan.district ?? null,
    targetOrgId: plan.targetOrgId ?? null,
    targetRivalId: plan.targetRivalId ?? null,
    cost: q.cost,
    chance: q.chance,
    startDay: state.day,
    endDay: state.day + q.days,
  };
  o.operations.push(op);
  return ok(`${OPS[plan.kind].name} is under way. Results in ${q.days} days.`, op.id);
}

function report(state: GameState, o: Organization, op: Operation, outcome: 'success' | 'partial' | 'failure', summary: string): void {
  state.opReports.unshift({ id: op.id, day: state.day, kind: op.kind, outcome, summary });
  if (state.opReports.length > 40) state.opReports.length = 40;
  addNews(state, 'underworld', outcome === 'failure' ? 'negative' : 'positive', `${OPS[op.kind].name}: ${outcome === 'success' ? 'success' : outcome === 'partial' ? 'partly worked' : 'failed'}`, summary);
  void o;
}

function loseMember(state: GameState, o: Organization, crew: string[], why: string): string | null {
  const candidates = o.members.filter((m) => crew.includes(m.id) && m.rank !== 'boss');
  if (!candidates.length) return null;
  const m = pick(state, candidates);
  o.members = o.members.filter((x) => x.id !== m.id);
  return `${m.name} ${why}.`;
}

function resolveOperation(state: GameState, o: Organization, op: Operation): void {
  const roll = nextRandom(state);
  const outcome: 'success' | 'partial' | 'failure' = roll < op.chance ? 'success' : roll < op.chance + (1 - op.chance) * 0.35 ? 'partial' : 'failure';
  const crew = o.members.filter((m) => op.crew.includes(m.id));
  const d = op.district;
  const acct = orgAccount(o.id);
  let summary = '';
  // Small crews draw less attention than big organizations.
  const scale = 0.5 + Math.min(1, totalTurf(state, o.id) / 120) * 0.6;
  const heat = (n: number) => (o.heat = clamp(o.heat + (n > 0 ? n * scale : n), 0, 100));
  const loyalty = (n: number) => crew.forEach((m) => (m.loyalty = clamp(m.loyalty + n, 0, 100)));
  if (outcome === 'success') crew.forEach((m) => m.skill < 95 && chance(state, 0.5) && m.skill++);

  switch (op.kind) {
    case 'expand': {
      if (!d) break;
      // The more you already hold, the harder each extra point is to win.
      const room = 1 - shareOf(state, o.id, d) / 120;
      const want = Math.round((outcome === 'success' ? randInt(state, 8, 14) : outcome === 'partial' ? 3 : 0) * room);
      let got = moveShare(state, d, o.id, null, want);
      if (got < want) {
        const others = Object.entries(state.territory[d]).filter(([id]) => id !== o.id).sort((a, b) => b[1] - a[1]);
        if (others.length) {
          const [victim] = others[0];
          got += moveShare(state, d, o.id, victim, want - got);
          if (state.organizations[victim]?.controlledBy === 'npc') changeRelation(state, o, victim, -10);
        }
      }
      heat(outcome === 'failure' ? 5 : 3);
      if (outcome === 'failure') loyalty(-3);
      summary = outcome === 'failure' ? `The push into ${DISTRICTS[d].name} went nowhere and drew attention.` : `Gained ${Math.round(got)}% of ${DISTRICTS[d].name}. You now hold ${Math.round(shareOf(state, o.id, d))}%.`;
      break;
    }
    case 'collect': {
      if (!d) break;
      const full = collectYield(state, o, d) * (0.7 + crew.length * 0.15);
      const amount = Math.round(outcome === 'success' ? full : outcome === 'partial' ? full * 0.5 : 0);
      if (amount > 0) transfer(state, WORLD, acct, amount, 'org_income', `Collection in ${DISTRICTS[d].name}`);
      o.lastCollect[d] = state.day;
      heat(outcome === 'failure' ? 6 : 4);
      summary = amount > 0 ? `Brought ${money(amount)} into the treasury from ${DISTRICTS[d].name}.` : `The collection in ${DISTRICTS[d].name} fell apart. Nothing came in.`;
      break;
    }
    case 'recruit': {
      if (outcome === 'failure') {
        heat(1);
        summary = 'Nobody suitable could be found this time.';
        break;
      }
      const m: OrgMember = { id: `pm-${state.counters.op}-${randInt(state, 100, 999)}`, name: `${pick(state, FIRST_NAMES)} ${pick(state, LAST_NAMES)}`, rank: 'associate', loyalty: randInt(state, 55, 80), skill: outcome === 'success' ? randInt(state, 40, 68) : randInt(state, 25, 45), weeklyCut: dollars(500) };
      o.members.push(m);
      summary = `${m.name} joined as an associate (skill ${m.skill}).`;
      break;
    }
    case 'legal': {
      const k = outcome === 'success' ? 1 : outcome === 'partial' ? 0.5 : 0.25;
      const cool = Math.round(randRange(state, 15, 25) * k);
      const setback = Math.round(randRange(state, 15, 25) * k);
      heat(-cool);
      o.investigation = clamp(o.investigation - setback, 0, 100);
      summary = `Heat down ${cool}, case set back ${setback}.`;
      break;
    }
    case 'turf': {
      const t = op.targetOrgId ? state.organizations[op.targetOrgId] : null;
      if (!t || !d) break;
      changeRelation(state, o, t.id, -25);
      delete o.pacts[t.id];
      if (outcome !== 'failure') {
        const got = moveShare(state, d, o.id, t.id, outcome === 'success' ? randInt(state, 10, 20) : 5);
        t.influence = clamp(t.influence - (outcome === 'success' ? 3 : 1), 0, 100);
        heat(5);
        summary = `Took ${Math.round(got)}% of ${DISTRICTS[d].name} from ${t.name}. They will want it back.`;
      } else {
        const lost = moveShare(state, d, t.id, o.id, randInt(state, 3, 8));
        heat(8);
        loyalty(-5);
        const gone = chance(state, 0.3) ? loseMember(state, o, op.crew, 'was arrested in the aftermath') : null;
        summary = `${t.name} was ready. You lost ${Math.round(lost)}% of ${DISTRICTS[d].name}.${gone ? ` ${gone}` : ''}`;
      }
      break;
    }
    case 'sabotage': {
      const r = op.targetRivalId ? state.rivals[op.targetRivalId] : null;
      if (!r) break;
      if (outcome !== 'failure') {
        const k = outcome === 'success' ? 1 : 0.5;
        r.momentum = clamp(r.momentum - 0.15 * k, -0.35, 0.35);
        r.baseRevenue = Math.round(r.baseRevenue * (1 - 0.03 * k));
        r.reputation = clamp(r.reputation - 4 * k, 0, 100);
        heat(6);
        addNews(state, 'competitor', 'negative', `Problems pile up at ${r.name}`, 'Disruptions and bad press are hurting business. Nobody can say where the trouble started.', { rivalId: r.id });
        summary = `${r.name} is struggling with sudden problems.`;
      } else {
        heat(10);
        state.player.reputation = clamp(state.player.reputation - 3, 0, 100);
        summary = `It went wrong, and rumors now link your name to trouble at ${r.name}. Public reputation down.`;
      }
      break;
    }
    case 'abduct': {
      const t = op.targetOrgId ? state.organizations[op.targetOrgId] : null;
      if (!t) break;
      changeRelation(state, o, t.id, outcome === 'success' ? -35 : -20);
      delete o.pacts[t.id];
      const senior = t.members.filter((m) => m.rank !== 'associate');
      if (outcome === 'success' && senior.length) {
        const captive = pick(state, senior);
        t.members = t.members.filter((m) => m.id !== captive.id);
        t.influence = clamp(t.influence - 2, 0, 100);
        heat(8);
        createHostageScene(state, o, t, captive, crew[0]?.name ?? 'Your crew');
        summary = `Your crew took ${captive.name}, a ${captive.rank} of ${t.name}. Decide what happens to them.`;
      } else if (outcome !== 'failure') {
        heat(5);
        summary = `${t.name} got their people clear at the last moment. Nobody was taken, but they know it was you.`;
      } else {
        heat(10);
        loyalty(-5);
        const victim = crew.filter((m) => m.rank !== 'boss');
        if (victim.length && chance(state, 0.4)) {
          const m = pick(state, victim);
          o.members = o.members.filter((x) => x.id !== m.id);
          createMemberTakenScene(state, o, t, m, true);
          summary = `It was a trap. ${t.name} grabbed ${m.name} instead.`;
        } else {
          const gone = chance(state, 0.3) ? loseMember(state, o, op.crew, 'was arrested in the aftermath') : null;
          summary = `${t.name} was waiting. The crew got out with nothing.${gone ? ` ${gone}` : ''}`;
        }
      }
      break;
    }
    case 'abduct_ceo': {
      const r = op.targetRivalId ? state.rivals[op.targetRivalId] : null;
      if (!r) break;
      if (outcome === 'success') {
        heat(10);
        createCeoScene(state, o, r, crew[0]?.name ?? 'Your crew');
        addNews(state, 'competitor', 'negative', `${r.ceo} missing`, `The CEO of ${r.name} has not been seen since last night. Police are asking questions.`, { rivalId: r.id });
        summary = `Your crew took ${r.ceo}, CEO of ${r.name}.`;
      } else {
        heat(outcome === 'partial' ? 6 : 12);
        if (outcome === 'failure') {
          state.player.reputation = clamp(state.player.reputation - 4, 0, 100);
          const gone = chance(state, 0.35) ? loseMember(state, o, op.crew, 'was arrested near the scene') : null;
          summary = `Private security was ready. Rumors connect you to it. Reputation −4.${gone ? ` ${gone}` : ''}`;
        } else summary = `${r.ceo} changed plans at the last minute. Nobody was taken.`;
      }
      break;
    }
    case 'abduct_boss': {
      const t = op.targetOrgId ? state.organizations[op.targetOrgId] : null;
      if (!t) break;
      changeRelation(state, o, t.id, -50);
      delete o.pacts[t.id];
      if (outcome === 'success') {
        heat(15);
        createBossScene(state, o, t, crew[0]?.name ?? 'Your crew');
        summary = `You have ${bossName(t)}. ${t.name} is in chaos.`;
      } else if (outcome === 'partial') {
        heat(10);
        t.influence = clamp(t.influence - 5, 0, 100);
        summary = `${bossName(t)} got away, but ${t.name} looks weaker for it.`;
      } else {
        heat(14);
        loyalty(-8);
        const victim = crew.filter((m) => m.rank !== 'boss');
        if (victim.length && chance(state, 0.5)) {
          const m = pick(state, victim);
          o.members = o.members.filter((x) => x.id !== m.id);
          createMemberTakenScene(state, o, t, m, true);
          summary = `${t.name} saw it coming and grabbed ${m.name}.`;
        } else {
          const gone = loseMember(state, o, op.crew, 'was arrested in the aftermath');
          summary = `It fell apart badly.${gone ? ` ${gone}` : ''}`;
        }
      }
      break;
    }
    case 'clean': {
      const cap = Math.min(frontCapacity(state), Math.max(0, balance(state, acct)));
      const amount = Math.round(outcome === 'success' ? cap : outcome === 'partial' ? cap * 0.6 : cap * 0.3);
      if (amount > 0) transfer(state, acct, PLAYER, amount, 'dividend', 'Funds moved through a front business');
      heat(outcome === 'failure' ? 8 : 1);
      summary = `${money(amount)} reached your personal account${outcome === 'failure' ? ', but the transfers drew scrutiny' : ''}.`;
      break;
    }
  }
  refreshTerritoryList(state, o);
  report(state, o, op, outcome, summary);
}

/** Keep captive choices current (odds change; older saves predate questioning). */
export function refreshCaptives(state: GameState, daily = false): void {
  const o = playerOrganization(state);
  if (!o) return;
  for (const s of o.situations) {
    if (s.kind !== 'hostage_held' || !s.captive) continue;
    s.rounds = s.rounds ?? 0;
    s.options = hostageOptions(state, s);
  }
  // Drop offers and events whose captive is no longer held.
  const ids = new Set(o.situations.map((x) => x.id));
  o.situations = o.situations.filter((x) => (x.kind !== 'swap_offer' || (ids.has(x.heldSituationId ?? '') && ids.has(x.takenSituationId ?? ''))) && (!x.linkedSituationId || ids.has(x.linkedSituationId)));
  if (!daily) return;
  maybeOfferSwap(state, o);
  captiveEvents(state, o);
}

/** Daily: finish operations that are due. */
export function resolveOperationsDaily(state: GameState): void {
  const o = playerOrganization(state);
  if (!o) return;
  refreshCaptives(state, true);
  const due = o.operations.filter((op) => op.endDay <= state.day);
  if (!due.length) return;
  o.operations = o.operations.filter((op) => op.endDay > state.day);
  for (const op of due) resolveOperation(state, o, op);
}

/* ------------------------------------------------------------------ */
/* Diplomacy & membership                                               */
/* ------------------------------------------------------------------ */

export function sendGift(state: GameState, orgId: string, amount: number): ActionResult {
  const o = playerOrganization(state);
  const t = state.organizations[orgId];
  if (!o || !t || t.controlledBy !== 'npc') return fail('Organization not found.');
  if (amount <= 0) return fail('Choose an amount.');
  if (balance(state, orgAccount(o.id)) < amount) return fail('The treasury does not hold that much.');
  transfer(state, orgAccount(o.id), WORLD, amount, 'org_upkeep', `Gift to ${t.name}`);
  const delta = Math.min(30, Math.round(amount / dollars(1500)));
  changeRelation(state, o, orgId, delta);
  return ok(`${t.name} accepts the gift. Relations +${delta} (now ${Math.round(relationOf(o, orgId))}).`);
}

export function proposeTruce(state: GameState, orgId: string): ActionResult {
  const o = playerOrganization(state);
  const t = state.organizations[orgId];
  if (!o || !t) return fail('Organization not found.');
  if (o.pacts[orgId]) return fail(`You already have a ${o.pacts[orgId]} with ${t.name}.`);
  if (relationOf(o, orgId) < -10) {
    changeRelation(state, o, orgId, -3);
    return fail(`${t.name} refuses. Improve relations first (they need to be above −10).`);
  }
  o.pacts[orgId] = 'truce';
  changeRelation(state, o, orgId, 5);
  addNews(state, 'underworld', 'positive', `Truce with ${t.name}`, 'Neither side will move against the other while it holds.');
  return ok(`Truce agreed with ${t.name}. They won't move on your turf while it holds.`);
}

export function proposeAlliance(state: GameState, orgId: string): ActionResult {
  const o = playerOrganization(state);
  const t = state.organizations[orgId];
  if (!o || !t) return fail('Organization not found.');
  if (o.pacts[orgId] !== 'truce') return fail('Agree a truce first.');
  if (relationOf(o, orgId) < 50) return fail(`${t.name} isn't ready. Relations must reach 50 (now ${Math.round(relationOf(o, orgId))}).`);
  const cost = dollars(20000);
  if (balance(state, orgAccount(o.id)) < cost) return fail(`Sealing an alliance costs ${money(cost)} from the treasury.`);
  transfer(state, orgAccount(o.id), WORLD, cost, 'org_upkeep', `Alliance with ${t.name}`);
  o.pacts[orgId] = 'alliance';
  addNews(state, 'underworld', 'positive', `Alliance with ${t.name}`, 'Your operations in their districts are more likely to succeed.');
  return ok(`Alliance sealed with ${t.name}. Operations in districts where they hold turf get better odds.`);
}

export function promoteMember(state: GameState, memberId: string): ActionResult {
  const o = playerOrganization(state);
  const m = o?.members.find((x) => x.id === memberId);
  if (!o || !m) return fail('Member not found.');
  if (m.rank === 'associate') {
    if (m.skill < 50) return fail(`${m.name} needs skill 50 to become a lieutenant.`);
    m.rank = 'lieutenant';
    m.weeklyCut = Math.max(m.weeklyCut * 2, dollars(1200));
  } else if (m.rank === 'lieutenant') {
    if (o.members.some((x) => x.rank === 'underboss')) return fail('You already have an underboss.');
    if (m.skill < 60) return fail(`${m.name} needs skill 60 to become underboss.`);
    m.rank = 'underboss';
    m.weeklyCut = Math.max(Math.round(m.weeklyCut * 1.6), dollars(2500));
  } else return fail(`${m.name} can't be promoted further.`);
  m.loyalty = clamp(m.loyalty + 15, 0, 100);
  return ok(`${m.name} is now ${m.rank === 'underboss' ? 'underboss' : 'a lieutenant'}. Weekly cut ${money(m.weeklyCut)}.`);
}

export function setPosture(state: GameState, orgId: string, posture: 'active' | 'low'): ActionResult {
  const o = state.organizations[orgId];
  if (!o || o.controlledBy !== 'player') return fail('Organization not found.');
  o.posture = posture;
  return ok(posture === 'low' ? `${o.name} is keeping a low profile. Income falls; heat cools.` : `${o.name} is back to full activity.`);
}

export function transferFromOrg(state: GameState, orgId: string, amount: number): ActionResult {
  const o = state.organizations[orgId];
  if (!o || o.controlledBy !== 'player') return fail('Organization not found.');
  if (amount <= 0) return fail('Enter a positive amount.');
  if (balance(state, orgAccount(o.id)) < amount) return fail('The treasury does not hold that much.');
  transfer(state, orgAccount(o.id), PLAYER, amount, 'dividend', `Withdrawal from ${o.name} treasury`);
  o.heat = clamp(o.heat + Math.min(12, amount / dollars(25000)), 0, 100);
  return ok(`Moved ${money(amount)} to your personal account. Heat increased.`);
}

export function transferToOrg(state: GameState, amount: number): ActionResult {
  const o = playerOrganization(state);
  if (!o) return fail('You have no organization.');
  if (amount <= 0) return fail('Enter a positive amount.');
  if (balance(state, PLAYER) < amount) return fail('You do not have that much cash.');
  transfer(state, PLAYER, orgAccount(o.id), amount, 'capital_injection', `Funding ${o.name}`);
  return ok(`Moved ${money(amount)} into the ${o.name} treasury.`);
}

export const FOUNDING_COST = dollars(25000);

/** Start an organization (for legitimate backgrounds). */
export function foundOrganization(state: GameState, name: string, district: DistrictId): ActionResult {
  if (playerOrganization(state)) return fail('You already run an organization.');
  const t = name.trim();
  if (t.length < 3 || t.length > 32) return fail('Name it with 3–32 characters.');
  if (Object.values(state.organizations).some((o) => o.name.toLowerCase() === t.toLowerCase())) return fail('That name is taken.');
  if (balance(state, PLAYER) < FOUNDING_COST) return fail(`You need ${money(FOUNDING_COST)} to start an organization.`);
  const org: Organization = {
    id: 'player-org',
    name: t,
    controlledBy: 'player',
    leader: state.player.name,
    members: [
      { id: 'pm-0', name: state.player.name, rank: 'boss', loyalty: 100, skill: Math.max(25, state.player.streetCred), weeklyCut: 0 },
      ...Array.from({ length: 2 }, (_, i) => ({ id: `pm-f${i}`, name: `${pick(state, FIRST_NAMES)} ${pick(state, LAST_NAMES)}`, rank: 'associate' as const, loyalty: randInt(state, 60, 80), skill: randInt(state, 35, 55), weeklyCut: dollars(500) })),
    ],
    influence: 6,
    heat: 5,
    territory: [],
    posture: 'active',
    description: 'A new organization with something to prove.',
    ...blankOrgFields(),
  };
  state.organizations[org.id] = org;
  state.balances[orgAccount(org.id)] = 0;
  transfer(state, PLAYER, orgAccount(org.id), FOUNDING_COST, 'capital_injection', `Founding ${t}`);
  moveShare(state, district, org.id, null, 4);
  refreshTerritoryList(state, org);
  addNews(state, 'underworld', 'neutral', `Word spreads of a new crew in ${DISTRICTS[district].name}`, `They call themselves ${t}.`);
  return ok(`${t} is up and running with two associates and a small foothold in ${DISTRICTS[district].name}.`);
}

/* ------------------------------------------------------------------ */
/* Situations                                                           */
/* ------------------------------------------------------------------ */

function newSituation(state: GameState, o: Organization, s: Omit<Situation, 'id' | 'expiresDay'>): void {
  state.counters.op++;
  o.situations.push({ ...s, id: `sit${state.counters.op}`, expiresDay: state.day + 14 });
}

function maybeCreateSituation(state: GameState, o: Organization): void {
  if (o.situations.length >= 2 || !chance(state, 0.22)) return;
  const options: (() => boolean)[] = [
    () => {
      const m = o.members.find((x) => x.rank !== 'boss' && x.skill > 50 && x.loyalty < 60);
      if (!m) return false;
      newSituation(state, o, {
        kind: 'demand_cut',
        title: `${m.name} wants a bigger cut`,
        body: `${m.name} (${m.rank}, skill ${m.skill}) says they're worth more than ${money(m.weeklyCut)} a week, and other people have noticed.`,
        options: [
          { id: 'agree', label: 'Agree', detail: `Cut rises 50%. Loyalty +25.` },
          { id: 'refuse', label: 'Refuse', detail: 'Loyalty −20. They might walk, and take contacts with them.' },
        ],
        defaultOption: 'refuse',
        memberId: m.id,
      });
      return true;
    },
    () => {
      if (o.investigation < 45) return false;
      const m = o.members.filter((x) => x.rank !== 'boss').sort((a, b) => b.skill - a.skill)[0];
      if (!m) return false;
      newSituation(state, o, {
        kind: 'investigation_target',
        title: `Investigators lean on ${m.name}`,
        body: `The case against ${o.name} is focusing on ${m.name}. What happens next depends on you.`,
        options: [
          { id: 'defend', label: `Pay for their defense (${money(dollars(20000))})`, detail: 'Case −15. Their loyalty +15.' },
          { id: 'cut', label: 'Cut them loose', detail: 'They leave the organization. Case −30. Everyone else loses 10 loyalty.' },
        ],
        defaultOption: 'cut',
        memberId: m.id,
        amount: dollars(20000),
      });
      return true;
    },
    () => {
      const rivals = Object.values(state.organizations).filter((x) => x.controlledBy === 'npc' && !o.pacts[x.id] && relationOf(o, x.id) > -40);
      if (!rivals.length) return false;
      const t = pick(state, rivals);
      const amount = dollars(randInt(state, 8, 20) * 1000);
      newSituation(state, o, {
        kind: 'rival_offer',
        title: `${t.name} proposes a truce`,
        body: `${bossName(t)} sends word: pay ${money(amount)} as a gesture and both sides keep to their own turf.`,
        options: [
          { id: 'accept', label: `Pay ${money(amount)}`, detail: 'Truce agreed. Relations +30.' },
          { id: 'decline', label: 'Decline', detail: 'Relations −10.' },
        ],
        defaultOption: 'decline',
        orgId: t.id,
        amount,
      });
      return true;
    },
    () => {
      const amount = dollars(randInt(state, 20, 60) * 1000);
      newSituation(state, o, {
        kind: 'opportunity',
        title: 'A contact offers a big score',
        body: `Someone you've worked with has a lucrative, risky opportunity. It could bring in around ${money(amount)}.`,
        options: [
          { id: 'take', label: 'Take it', detail: '55% chance of the money and +5 influence; otherwise heat +15.' },
          { id: 'pass', label: 'Pass', detail: 'Nothing happens.' },
        ],
        defaultOption: 'pass',
        amount,
      });
      return true;
    },
  ];
  // Try in a random order until one fits.
  const order = options.map((f, i) => ({ f, k: nextRandom(state) + i * 0 })).sort((a, b) => a.k - b.k);
  for (const { f } of order) if (f()) return;
}

/* ---------------- Kidnapping scenes ---------------- */

const RANK_VALUE: Record<OrgMember['rank'], number> = { boss: 3, underboss: 2, lieutenant: 1.3, associate: 0.8 };

function captiveValue(m: OrgMember): number {
  return dollars(Math.round(((12000 + m.skill * 350) * RANK_VALUE[m.rank]) / 1000) * 1000);
}

/** Biggest district an organization holds, or null. */
function strongestDistrict(state: GameState, orgId: string): DistrictId | null {
  const ds = DISTRICT_ORDER.filter((d) => shareOf(state, orgId, d) > 0).sort((a, b) => shareOf(state, orgId, b) - shareOf(state, orgId, a));
  return ds[0] ?? null;
}

/** Pick a scene variant at random, never the same one twice in a row for this kind of scene. */
function pickVariant(state: GameState, o: Organization, key: string, count: number): number {
  const mem = (o.sceneMemory ??= {});
  let v = randInt(state, 0, count - 1);
  if (count > 1 && v === mem[key]) v = (v + 1 + randInt(state, 0, count - 2)) % count;
  mem[key] = v;
  return v;
}

const PERSONALITY: Record<CaptivePersonality, { label: string; note: string }> = {
  tough: { label: 'Tough', note: 'holds out longer, worth more' },
  scared: { label: 'Scared', note: 'cracks fast, but might talk to the police later' },
  smart: { label: 'Smart', note: 'looks for a way to make a deal' },
};

export const MAX_ROUNDS = 3;
/** Days a captive can be held before the default (release) applies; each round of questioning adds a week. */
const HOLD_DAYS = 21;

function flipChance(c: OrgMember): number {
  return clamp(0.85 - c.loyalty / 100 + 0.15, 0.1, 0.85);
}

/** The choices for a captive you hold, rebuilt after every round so the numbers stay current. */
function hostageOptions(state: GameState, s: Situation): Situation['options'] {
  const t = s.orgId ? state.organizations[s.orgId] : null;
  const c = s.captive!;
  const name = t?.name ?? 'Their people';
  const d = s.district;
  const turf = d && t ? Math.min(12, Math.round(shareOf(state, t.id, d))) : 0;
  const rounds = s.rounds ?? 0;
  const opts: Situation['options'] = [];
  if (rounds < MAX_ROUNDS)
    opts.push({
      id: 'interrogate',
      label: `Question them (round ${rounds + 1} of ${MAX_ROUNDS})`,
      detail: `Keep them longer and make them talk. ${['They may give up a weak spot in their turf', 'They may give up where money is kept', 'They may give up who feeds the police'][rounds]}. Heat +4, relations −10, their loyalty drops (easier to turn). Some risk their people find the place.`,
    });
  opts.push(
    { id: 'ransom', label: `Demand ${money(s.amount ?? 0)}`, detail: `${name} pays to get them back. Relations −10.` },
    ...(d && turf > 0 ? [{ id: 'turf', label: `Trade for turf in ${DISTRICTS[d].name}`, detail: `${name} hands over ${turf}% of ${DISTRICTS[d].name}. Relations −15.` }] : []),
    { id: 'flip', label: 'Try to turn them', detail: `${Math.round(flipChance(c) * 100)}% chance they join you as a lieutenant. If not, they escape back to ${name}.` },
    { id: 'release', label: 'Let them go', detail: 'A show of restraint. Relations +25, heat −5.' },
  );
  return opts;
}

function createHostageScene(state: GameState, o: Organization, t: Organization, captive: OrgMember, crewLead: string): void {
  const c: OrgMember = { ...captive, personality: captive.personality ?? pick(state, ['tough', 'scared', 'smart'] as CaptivePersonality[]) };
  const n = c.name;
  const variants: string[][] = [
    [
      'Just after midnight.',
      'A dark sedan rolls into a shuttered warehouse in Wynwood. The door shuts behind it.',
      `${crewLead} steps out and opens the back. ${n}, ${c.rank} of ${t.name}, climbs out, hooded, hands tied.`,
      'They walk them to the back room and tie them to a chair under a single bulb.',
      `By sunrise ${bossName(t)} knows. A go-between brings one message: they want their person back, unharmed.`,
      'What happens next is your call.',
    ],
    [
      '1:30 AM. South Beach. The bass from the club shakes the alley.',
      `${n} steps out the back door for a phone call. ${crewLead} is already waiting.`,
      'Thirty seconds later the alley is empty. A phone lies face-up on the wet pavement, still ringing.',
      'Across town, they tie the captive to the chair in the back room and pull the hood tight.',
      `By morning, every member of ${t.name} is checking the street behind them.`,
      'The phone keeps ringing. Nobody answers.',
    ],
    [
      'The marina at Bayside, 4 AM. Fog on the water.',
      `${n} came to check on a shipment. The boat was yours, not theirs.`,
      `${crewLead} keeps the engine low all the way up the river. Nobody on shore looks twice.`,
      'At the warehouse they sit the captive down, tie the wrists to the chair, and leave the bulb on.',
      `${t.name} finds the empty slip at dawn. They know exactly who has the boat.`,
      'The tide goes out. The decision stays with you.',
    ],
    [
      'A "business dinner" in Little Havana. Your people booked every table.',
      `${n} sits down, orders a cafecito, and realizes nobody in the room is a customer.`,
      `${crewLead} sits down across the table and smiles. "Finish your coffee. Then we take a drive."`,
      'An hour later the cup is cold and the captive is tied to the chair in the back room.',
      `${bossName(t)} gets a photo of the empty table with the check still on it.`,
      'They want their person back. You want something too.',
    ],
    [
      '6 AM. A gym parking lot in Brickell. The sun is barely up.',
      `${n} keeps a routine: same car, same time, same spot. ${crewLead} noticed.`,
      'The trunk is still open when the van pulls away. A gym bag sits on the asphalt.',
      'By 7, the captive is tied to the chair under the bulb, still in workout clothes.',
      `${t.name} finds the car with the keys in it. The message is clear.`,
      'What happens next is your call.',
    ],
  ];
  const v = pickVariant(state, o, 'capture', variants.length);
  newSituation(state, o, {
    kind: 'hostage_held',
    title: `You are holding ${n}`,
    body: `${n}, a ${c.rank} of ${t.name} (skill ${c.skill}), is tied up in your hideout. ${PERSONALITY[c.personality!].label}: ${PERSONALITY[c.personality!].note}. ${bossName(t)} wants them back.`,
    options: [],
    defaultOption: 'release',
    orgId: t.id,
    amount: Math.round(captiveValue(c) * (c.personality === 'tough' ? 1.3 : 1)),
    captive: c,
    district: strongestDistrict(state, t.id) ?? undefined,
    rounds: 0,
    startDay: state.day,
    art: 'warehouse',
    scene: variants[v],
  });
  const s = o.situations[o.situations.length - 1];
  s.expiresDay = state.day + HOLD_DAYS;
  s.options = hostageOptions(state, s);
}

/** One round of questioning. Keeps the situation open, plays a new scene, gives a reward. */
function interrogate(state: GameState, o: Organization, s: Situation): ActionResult {
  const t = s.orgId ? state.organizations[s.orgId] : null;
  const c = s.captive;
  if (!t || !c) return fail('That person is no longer here.');
  const rounds = s.rounds ?? 0;
  if (rounds >= MAX_ROUNDS) return fail('They have nothing left to give.');
  if ((s.nextRoundDay ?? 0) > state.day) return fail(`Give it until ${s.nextRoundDay! - state.day === 1 ? 'tomorrow' : `${s.nextRoundDay! - state.day} days from now`}.`);
  const acct = orgAccount(o.id);
  o.heat = clamp(o.heat + 4, 0, 100);
  changeRelation(state, o, t.id, -10);
  c.loyalty = clamp(c.loyalty - randInt(state, 12, 20), 0, 100);
  s.rounds = rounds + 1;
  s.nextRoundDay = state.day + 2;
  s.expiresDay = Math.max(s.expiresDay, state.day + 7);
  s.art = 'room';
  const resist = chance(state, clamp(c.loyalty / 160 + (c.personality === 'tough' ? 0.25 : c.personality === 'scared' ? -0.2 : 0), 0.03, 0.75));
  const openers = [
    ['The back room. One bulb, one chair.', `The hood comes off. ${c.name} squints into the light and says nothing.`],
    ['3 AM. Rain on the tin roof.', `${c.name} hasn't slept. The coffee on the table has gone cold. Nobody offered them any.`],
    ['Your crew drags a second chair across the concrete and sits down, close.', `${c.name} stares at the wall like it owes them money.`],
    ['The bulb flickers. Someone outside laughs at a joke you can\'t hear.', `${c.name} keeps glancing at the door, counting the minutes.`],
    [`You let ${c.name} wait a whole day alone first.`, 'When the door finally opens, they are almost relieved to see anyone.'],
  ];
  const open = [...openers[pickVariant(state, o, 'question', openers.length)]];
  let reward = '';
  if (resist) {
    open.push(`${c.name} holds out. Hours go by. Not a word worth anything.`, 'Your crew looks at you. There will be another night.');
    reward = `${c.name} held out this round.`;
  } else if (rounds === 0) {
    const d = s.district ?? strongestDistrict(state, t.id);
    const got = d ? moveShare(state, d, o.id, t.id, randInt(state, 4, 8)) : 0;
    if (d) {
      refreshTerritoryList(state, o);
      refreshTerritoryList(state, t);
    }
    open.push('By the second hour, the story changes.', d ? `${c.name} names the blocks in ${DISTRICTS[d].name} that ${t.name} can't cover.` : `${c.name} names the gaps in ${t.name}'s turf.`, 'Your people move in before morning.');
    reward = d ? `You took ${Math.round(got)}% of ${DISTRICTS[d].name} from ${t.name}.` : 'Nothing usable this time.';
  } else if (rounds === 1) {
    const cash = dollars(randInt(state, 12, 35) * 1000);
    transfer(state, WORLD, acct, cash, 'org_income', `Cash recovered on a tip from ${c.name}`);
    open.push('This time it goes faster. They know how this ends.', `An address. A locker. A number that opens it.`, `Your crew comes back with ${money(cash)}.`);
    reward = `${money(cash)} went into the treasury.`;
  } else {
    const cut = randInt(state, 12, 20);
    o.investigation = clamp(o.investigation - cut, 0, 100);
    t.influence = clamp(t.influence - 3, 0, 100);
    open.push('Last round. They look tired, and scared of their own side now.', `${c.name} gives up a name: the person feeding information to the investigators.`, 'You make sure that source dries up.');
    reward = `The case against you drops ${cut}%. ${t.name} loses influence.`;
  }
  if (c.personality === 'scared' && chance(state, 0.2)) {
    o.investigation = clamp(o.investigation + 8, 0, 100);
    reward += ' They were scared enough to mention a detective\'s name. That cuts both ways: the case +8.';
  }
  // Their people may find the place.
  if (chance(state, (0.05 + rounds * 0.06) * hideoutStats(o).escape)) {
    open.push(`Then headlights outside. ${t.name} found the warehouse.`, `In the confusion, ${c.name} is gone.`);
    o.situations = o.situations.filter((x) => x.id !== s.id);
    returnCaptive(state, s);
    o.heat = clamp(o.heat + 5, 0, 100);
    addNews(state, 'underworld', 'negative', `${c.name} escapes`, `${t.name} found where you were holding them. ${reward}`);
    s.scene = open;
    return ok(`${reward} But ${t.name} found the place and ${c.name} escaped.`, 'ended');
  }
  open.push(rounds + 1 < MAX_ROUNDS ? 'They go back under the hood. Your call what comes next.' : 'They have nothing left to give. Time to decide what to do with them.');
  s.scene = open;
  s.seen = false;
  s.title = `Questioning ${c.name}: round ${rounds + 1}`;
  s.body = `${c.name} (${c.rank} of ${t.name}) is still tied up in the back room. Loyalty to ${t.name}: ${c.loyalty}. Rounds done: ${s.rounds}/${MAX_ROUNDS}.`;
  s.options = hostageOptions(state, s);
  addNews(state, 'underworld', 'positive', `${c.name} talks`, reward);
  return ok(reward, 'continue');
}

function takenVariants(state: GameState, o: Organization, t: Organization, m: OrgMember, ransom: number, d: DistrictId | null): string[] {
  const give = d ? DISTRICTS[d].name : "what you're willing to give up";
  const variants: string[][] = [
    [
      "2:14 AM. Your phone lights up with a number you don't recognize.",
      `A photo: ${m.name}, sitting in a room you've never seen. Unhurt. For now.`,
      `Then a voice from ${t.name}: "You've been stepping on our turf. Now we have something of yours."`,
      `"${money(ransom)}. Or we talk about ${give}."`,
    ],
    [
      `${m.name}'s car is found idling outside a Wynwood gym. Driver door open. Engine still warm.`,
      'No phone. No wallet. Just the keys in the ignition and a gym bag on the seat.',
      `At noon, a kid on a bike drops an envelope at your door. Inside: ${m.name}'s watch and a phone number.`,
      `${t.name} answers on the first ring. "${money(ransom)}. Or ${give}. Your choice."`,
    ],
    [
      'A package arrives at your front business. No return address.',
      `Inside: ${m.name}'s phone, screen cracked, and a handwritten note.`,
      `"We have your friend. They're fine. They'll stay fine as long as you're reasonable." Signed: ${t.name}.`,
      `On the back, two numbers: ${money(ransom)}, and the name ${give}.`,
    ],
    [
      'A video call from an unknown number. You answer.',
      `The camera shows a bare room. Someone pulls a hood off. ${m.name} squints into the light, tied to a chair.`,
      `"Say hello to your boss," a voice says. ${m.name} looks straight into the camera and says nothing. Good.`,
      `The call ends. A text follows: "${money(ransom)}. Or ${give}. Tick tock." - ${t.name}`,
    ],
    [
      'South Beach, closing time. A bouncer you pay calls you at 3 AM.',
      `"Your guy ${m.name} walked out with two people I didn't know. They put him in a car. He didn't want to go."`,
      `By sunrise, ${t.name} has sent word through a bartender you both use.`,
      `"${money(ransom)}, or ${give}. Don't make us ask twice."`,
    ],
  ];
  return variants[pickVariant(state, o, 'taken', variants.length)];
}

function createMemberTakenScene(state: GameState, o: Organization, t: Organization, m: OrgMember, ambush = false): void {
  const ransom = captiveValue(m);
  const takenArt: SceneArt = ambush ? 'room' : pick(state, ['room', 'face', 'garage', 'room'] as SceneArt[]);
  const d = strongestDistrict(state, o.id);
  const turf = d ? Math.min(10, Math.round(shareOf(state, o.id, d))) : 0;
  newSituation(state, o, {
    kind: 'member_taken',
    title: `${t.name} took ${m.name}`,
    body: `${m.name} (${m.rank}, skill ${m.skill}) is being held by ${t.name}. They want ${money(ransom)}${d && turf ? ` or ${turf}% of ${DISTRICTS[d].name}` : ''}.`,
    options: [
      { id: 'pay', label: `Pay ${money(ransom)}`, detail: `${m.name} comes home. Their loyalty +15.` },
      ...(d && turf > 0 ? [{ id: 'turf', label: `Give up ${turf}% of ${DISTRICTS[d].name}`, detail: `${m.name} comes home. ${t.name} gets the turf.` }] : []),
      { id: 'rescue', label: 'Send a crew to get them back', detail: 'Needs 2 free members. Odds depend on their skill. Success: relations −15, heat +6. Failure: you lose them and maybe more.' },
      { id: 'refuse', label: 'Refuse to deal', detail: `${m.name} is cut loose and leaves Miami. Everyone else loses 8 loyalty.` },
    ],
    defaultOption: 'refuse',
    orgId: t.id,
    amount: ransom,
    captive: m,
    district: d ?? undefined,
    scene: ambush
      ? [
          'The job went wrong in seconds.',
          `Headlights everywhere. By the time the crew scattered, ${m.name} was gone.`,
          `An hour later a message from ${t.name}: "You came for one of ours. Now we have one of yours."`,
          `"${money(ransom)}, or we talk about what you're willing to give up."`,
        ]
      : takenVariants(state, o, t, m, ransom, d),
    art: takenArt,
  });
}

/* ---------------- More capture scenes (CEO, boss, swap, executive) ---------------- */

function bossName(t: Organization): string {
  return t.leader && t.leader !== 'Unknown' ? t.leader : `the head of ${t.name}`;
}

function pseudoCaptive(id: string, name: string, rank: OrgMember['rank'] = 'boss'): OrgMember {
  return { id, name, rank, loyalty: 70, skill: 60, weeklyCut: 0 };
}

const MAX_STAKE_HELD = 0.49;

function createCeoScene(state: GameState, o: Organization, r: Rival, crewLead: string): void {
  const ransom = dollars(Math.max(60000, Math.min(600000, Math.round(rivalValuation(state, r) * 0.04 / 100 / 1000) * 1000)));
  const stake = Math.max(0, Math.min(0.2, MAX_STAKE_HELD - r.playerStake));
  newSituation(state, o, {
    kind: 'ceo_held',
    title: `You are holding ${r.ceo}`,
    body: `${r.ceo}, CEO of ${r.name}, is tied to the chair in their own office after hours. The longer this lasts, the more police attention it draws.`,
    options: [
      ...(stake > 0.01 ? [{ id: 'stake', label: `Make them sign over ${pct(stake)} of ${r.name}`, detail: `You own the stake for nothing and collect its dividends. Heat +6.` }] : []),
      { id: 'backoff', label: 'Make them back off your markets', detail: `${r.name} cuts prices no more, shrinks 12% and loses momentum.` },
      { id: 'ransom', label: `Ransom: ${money(ransom)}`, detail: 'The family pays. Money goes to your treasury. Heat +4.' },
      { id: 'release', label: 'Let them go', detail: 'Heat −4. They never saw your face. Probably.' },
    ],
    defaultOption: 'release',
    rivalId: r.id,
    amount: ransom,
    captive: pseudoCaptive(`ceo-${r.id}`, r.ceo),
    art: 'ceo',
    scene: [
      '11:40 PM. Brickell. The last cleaner leaves the 40th floor.',
      `${crewLead} waits until the elevator doors close.`,
      `${r.ceo} looks up from the desk. Then the lights go off.`,
      'When they come back on, the CEO is tied to the expensive leather chair, staring at the city.',
      `"Do you know who I am?" Your crew does. That's the point.`,
      'Everything they own is on the table now.',
    ],
  });
  const s = o.situations[o.situations.length - 1];
  s.expiresDay = state.day + 10;
}

function createBossScene(state: GameState, o: Organization, t: Organization, crewLead: string): void {
  const ransom = dollars(Math.round(t.influence * 4) * 1000);
  newSituation(state, o, {
    kind: 'boss_held',
    title: `You are holding ${bossName(t)}`,
    body: `The leader of ${t.name} sits at the head of a long table in a closed restaurant, hands tied, surrounded by your people. ${t.name} is leaderless and scared.`,
    options: [
      { id: 'takeover', label: `Take over ${t.name.endsWith('s') ? `${t.name}'` : `${t.name}'s`} turf`, detail: 'You take 60% of every district they hold, half their people join you, they lose most of their influence. Heat +15, case +15.' },
      { id: 'puppet', label: 'Make them work for you', detail: `${t.name} becomes your ally and pays ${money(ransom / 2)} now as tribute. Relations jump to +40.` },
      { id: 'exile', label: 'Exile them from Miami', detail: `${t.name} gets a new leader, loses influence and a third of its turf goes back up for grabs.` },
      { id: 'ransom', label: `Ransom: ${money(ransom)}`, detail: `${t.name} pays to get their boss back. They will never forget it.` },
    ],
    defaultOption: 'exile',
    orgId: t.id,
    amount: ransom,
    captive: pseudoCaptive(`boss-${t.id}`, bossName(t)),
    art: 'boss',
    scene: [
      'Little Havana, 3 AM. The restaurant closed hours ago.',
      `${crewLead} pulls out the chair at the head of the long table.`,
      `${bossName(t)} sits down slowly. Wrists tied. Not a hair out of place.`,
      'Your people fill the room. Nobody speaks.',
      `"You know what happens if you do this," the boss says. "Whatever you choose, choose it carefully."`,
      `For one night, you decide the future of ${t.name}.`,
    ],
  });
  const s = o.situations[o.situations.length - 1];
  s.expiresDay = state.day + 10;
}

function createExecTakenScene(state: GameState, o: Organization, t: Organization, e: Executive): void {
  const ransom = dollars(Math.round(e.salary / 100 / 2 / 1000) * 1000);
  newSituation(state, o, {
    kind: 'exec_taken',
    title: `${t.name} took your ${e.role.toUpperCase()}`,
    body: `${e.name}, your ${e.role.toUpperCase()}, was taken from a parking garage after work. Their work for your companies has stopped. ${t.name} wants ${money(ransom)} from you personally.`,
    options: [
      { id: 'pay', label: `Pay ${money(ransom)} from your own cash`, detail: `${e.name} comes back, shaken but loyal (+15).` },
      { id: 'rescue', label: 'Send your crew', detail: 'Uses your organization. Odds depend on your best free members.' },
      { id: 'police', label: 'Go to the police', detail: `70% chance they find ${e.name}. Heat −10, but the case against you +12 and ${t.name} is furious.` },
      { id: 'refuse', label: 'Refuse', detail: `${e.name} quits and leaves Miami. Reputation −3.` },
    ],
    defaultOption: 'refuse',
    orgId: t.id,
    amount: ransom,
    captiveExec: { ...e },
    art: 'garage',
    scene: [
      '7:52 PM. Level 3 of the garage under your office tower.',
      `${e.name} drops the briefcase reaching for the car keys.`,
      'A van door slides open behind them. Ten seconds. No witnesses.',
      `At 9 PM your phone rings. ${t.name}: "Your ${e.role.toUpperCase()} works for us tonight."`,
      `"${money(ransom)}. Your money, not the organization's."`,
    ],
  });
}

/** If you hold one of theirs and they hold one of yours, they offer a trade. */
function maybeOfferSwap(state: GameState, o: Organization): void {
  for (const held of o.situations.filter((x) => x.kind === 'hostage_held' && x.orgId)) {
    const taken = o.situations.find((x) => x.kind === 'member_taken' && x.orgId === held.orgId);
    if (!taken || o.situations.some((x) => x.kind === 'swap_offer' && x.orgId === held.orgId)) continue;
    const t = state.organizations[held.orgId!];
    if (!t) continue;
    newSituation(state, o, {
      kind: 'swap_offer',
      title: `${t.name} offers a trade`,
      body: `${held.captive?.name} for ${taken.captive?.name}. Midnight, an empty road out past the Everglades levee. Bring only who you need.`,
      options: [
        { id: 'swap', label: 'Make the trade', detail: `Both go home. If ${t.name} tries a double-cross, you could lose ${taken.captive?.name} for good.` },
        { id: 'swap_ready', label: `Trade, with backup hidden nearby (${money(dollars(8000))})`, detail: 'If they double-cross, you win and keep both. If they play fair and spot your backup, relations −10.' },
        { id: 'refuse', label: 'Refuse', detail: 'Nothing changes. Relations −5.' },
      ],
      defaultOption: 'refuse',
      orgId: t.id,
      amount: dollars(8000),
      heldSituationId: held.id,
      takenSituationId: taken.id,
      art: 'swap',
      scene: [
        'Midnight. An empty road where Miami runs out and the Everglades begin.',
        'Two black SUVs, headlights on, forty feet apart. Fog rolling off the swamp.',
        `On your side, ${held.captive?.name}, hooded. On theirs, ${taken.captive?.name}.`,
        'Both crews walk their captive toward the middle. Slowly.',
        'Everybody is watching everybody else\'s hands.',
      ],
    });
  }
}

function resolveSwap(state: GameState, o: Organization, s: Situation, optionId: string): string {
  const held = o.situations.find((x) => x.id === s.heldSituationId);
  const taken = o.situations.find((x) => x.id === s.takenSituationId);
  const t = s.orgId ? state.organizations[s.orgId] : null;
  if (!held || !taken || !t) return 'The trade is off: one of them is no longer being held.';
  if (optionId === 'refuse') {
    changeRelation(state, o, t.id, -5);
    return 'You turned the trade down.';
  }
  const aggression = NPC_ORGS.find((d) => d.id === t.id)?.aggression ?? 0.3;
  const doubleCross = chance(state, 0.15 + aggression * 0.35);
  const backup = optionId === 'swap_ready';
  if (backup) transfer(state, orgAccount(o.id), WORLD, s.amount ?? 0, 'org_upkeep', 'Backup crew for the swap');
  const done = (x: Situation) => (o.situations = o.situations.filter((y) => y.id !== x.id));
  const home = () => taken.captive && o.members.push({ ...taken.captive, loyalty: clamp(taken.captive.loyalty + 15, 0, 100) });
  if (!doubleCross) {
    home();
    returnCaptive(state, held);
    done(held);
    done(taken);
    changeRelation(state, o, t.id, backup ? -10 : 10);
    return backup ? `Clean trade, but ${t.name} spotted your backup. ${taken.captive?.name} is home.` : `Clean trade. ${taken.captive?.name} is home.`;
  }
  if (backup) {
    home();
    done(taken);
    changeRelation(state, o, t.id, -15);
    o.influence = clamp(o.influence + 4, 0, 100);
    addNews(state, 'underworld', 'positive', 'Double-cross fails', `${t.name} tried to cheat the trade. Your backup was ready.`);
    return `${t.name} tried a double-cross. Your backup was ready: ${taken.captive?.name} is home and you still hold ${held.captive?.name}.`;
  }
  returnCaptive(state, held);
  done(held);
  changeRelation(state, o, t.id, -20);
  addNews(state, 'underworld', 'negative', 'Double-crossed', `${t.name} took their person back and kept yours.`);
  return `Double-cross. ${t.name} grabbed ${held.captive?.name} back and kept ${taken.captive?.name}.`;
}

/* ---------------- Hideouts ---------------- */

export const HIDEOUTS = [
  { name: 'Rented warehouse, Wynwood', cost: 0, upkeep: 0, escape: 1, police: 1, capacity: 1, note: 'Basic. One captive at a time.' },
  { name: 'Boathouse on the Waterfront', cost: dollars(30000), upkeep: dollars(600), escape: 0.7, police: 0.8, capacity: 2, note: 'Quiet, with a way out by water. Two captives.' },
  { name: 'Basement under a Little Havana bakery', cost: dollars(90000), upkeep: dollars(1500), escape: 0.45, police: 0.55, capacity: 3, note: 'Thick walls, loyal owner. Three captives.' },
  { name: 'Private compound, edge of the Everglades', cost: dollars(250000), upkeep: dollars(3500), escape: 0.25, police: 0.35, capacity: 4, note: 'Fenced, guarded, miles from anyone. Four captives.' },
];

export function hideoutStats(o: Organization) {
  return HIDEOUTS[clamp(o.hideout ?? 0, 0, HIDEOUTS.length - 1)];
}

export function heldCount(o: Organization): number {
  return o.situations.filter((x) => x.kind === 'hostage_held' || x.kind === 'ceo_held' || x.kind === 'boss_held').length;
}

export function upgradeHideout(state: GameState): ActionResult {
  const o = playerOrganization(state);
  if (!o) return fail('You have no organization.');
  const next = (o.hideout ?? 0) + 1;
  if (next >= HIDEOUTS.length) return fail('You already have the best hideout.');
  const h = HIDEOUTS[next];
  if (balance(state, orgAccount(o.id)) < h.cost) return fail(`The treasury needs ${money(h.cost)}.`);
  transfer(state, orgAccount(o.id), WORLD, h.cost, 'org_upkeep', `Hideout: ${h.name}`);
  o.hideout = next;
  return ok(`New hideout: ${h.name}.`);
}

/* ---------------- Events while you hold someone ---------------- */

function linkedEventPending(o: Organization, s: Situation): boolean {
  return o.situations.some((x) => x.linkedSituationId === s.id);
}

function captiveArt(c: OrgMember | undefined): SceneArt {
  return c && isFemaleName(c.name) ? 'woman' : 'face';
}

/** Daily: things that happen while a captive is in your hideout. */
function captiveEvents(state: GameState, o: Organization): void {
  const h = hideoutStats(o);
  for (const s of o.situations.filter((x) => x.kind === 'hostage_held' && x.captive)) {
    if (linkedEventPending(o, s)) continue;
    const c = s.captive!;
    const used = (s.usedEvents ??= []);
    const t = s.orgId ? state.organizations[s.orgId] : null;
    if (!t) continue;
    const held = state.day - (s.startDay ?? state.day);
    const link = { linkedSituationId: s.id, orgId: t.id, captive: { ...c } };
    if (chance(state, 0.022 * h.escape)) {
      newSituation(state, o, {
        ...link,
        kind: 'escape_attempt',
        title: `Noise from the back room`,
        body: `Something is going on with ${c.name}. Your guard heard the chair scrape across the floor.`,
        options: [
          { id: 'check', label: 'Go check on it', detail: '75% you catch it in time (their loyalty drops). 25% they slip past you.' },
          { id: 'guard', label: `Post an extra guard (${money(dollars(3000))})`, detail: 'The attempt fails for sure.' },
          { id: 'ignore', label: 'Ignore it', detail: '50% they get away.' },
        ],
        defaultOption: 'ignore',
        amount: dollars(3000),
        art: captiveArt(c),
        scene: [
          'The middle of the night. The hideout is quiet.',
          `Then a scrape. Wood on concrete. ${c.name}'s chair, moving.`,
          'Your guard looks at the door, then at you, on the phone.',
          `"I think ${c.name} is working the ropes loose. What do you want me to do?"`,
        ],
      });
      o.situations[o.situations.length - 1].expiresDay = state.day + 1;
      continue;
    }
    if (held > 10 && chance(state, 0.02 * h.police * (0.5 + o.heat / 100))) {
      newSituation(state, o, {
        ...link,
        kind: 'police_close',
        title: 'Police are asking questions nearby',
        body: `Unmarked cars have been circling near where you are holding ${c.name}. Someone talked, or someone noticed.`,
        options: [
          { id: 'move', label: `Move ${c.name} tonight (${money(dollars(10000))})`, detail: 'New location, clean start. Heat −3.' },
          { id: 'keep', label: 'Sit tight', detail: `${Math.round(55 * h.police)}% chance of a raid: ${c.name} is freed, heat +10, case +20.` },
          { id: 'release', label: `Let ${c.name} go before they arrive`, detail: 'Nobody gets caught. You get nothing.' },
        ],
        defaultOption: 'keep',
        amount: dollars(10000),
        art: 'warehouse',
        scene: [
          'A gray sedan has passed the hideout three times today.',
          'Same driver. Same sunglasses. Never stops.',
          'Your lookout calls: "There are two of them now. And one is taking pictures."',
          `Inside, ${c.name} hears the change in everyone's voice and almost smiles.`,
        ],
      });
      continue;
    }
    if (!used.includes('family') && held > 3 && chance(state, 0.012)) {
      used.push('family');
      const amount = Math.round(captiveValue(c) * 0.6);
      newSituation(state, o, {
        ...link,
        kind: 'family_visit',
        title: `${c.name}'s family comes to you`,
        body: `${c.name}'s older sibling found a way to reach you directly, without going through ${t.name}.`,
        options: [
          { id: 'money', label: `Take ${money(amount)} and let ${c.name} go`, detail: 'Their family pays. Money goes to the treasury.' },
          { id: 'favor', label: 'Take a favor instead', detail: `They know a judge. The case against you drops 12%. ${c.name} goes home.` },
          { id: 'refuse', label: 'Send them away', detail: `${c.name} hears about it. Their loyalty to ${t.name} drops 10.` },
        ],
        defaultOption: 'refuse',
        amount,
        art: 'boss',
        scene: [
          'A woman in church clothes is waiting at your restaurant when it opens.',
          `"I'm here about ${c.name}. I don't care about ${t.name}. I care about my family."`,
          'She puts an envelope on the table. Then a business card with a judge\'s name on it.',
          '"Money or a favor. Either one. Just let them come home."',
        ],
      });
      continue;
    }
    if (!used.includes('deal') && ((s.rounds ?? 0) >= 2 || c.personality === 'smart') && chance(state, c.personality === 'smart' ? 0.04 : 0.02)) {
      used.push('deal');
      newSituation(state, o, {
        ...link,
        kind: 'captive_deal',
        title: `${c.name} wants to make a deal`,
        body: `${c.name} says they can give you ${bossName(t)}: routines, drivers, where they sleep. In return, they walk free.`,
        options: [
          { id: 'accept', label: 'Take the deal', detail: `${c.name} goes free. Grabbing ${bossName(t)} gets much easier, and you take 5% of their turf now.` },
          { id: 'refuse', label: 'No deals', detail: 'Nothing changes.' },
        ],
        defaultOption: 'refuse',
        art: captiveArt(c),
        scene: [
          `${c.name} asks for the guard to leave the room. Then asks for you.`,
          '"I know how this ends for me if I go back. So let\'s not do that."',
          `"I can give you ${bossName(t)}. Where they eat. Who drives them. When they are alone."`,
          '"All I want is a car to the airport. One way."',
        ],
      });
    }
  }
}

function resolveCaptiveEvent(state: GameState, o: Organization, s: Situation, optionId: string): string {
  const held = o.situations.find((x) => x.id === s.linkedSituationId);
  if (!held || !held.captive) return 'The captive is no longer being held.';
  const c = held.captive;
  const t = held.orgId ? state.organizations[held.orgId] : null;
  const acct = orgAccount(o.id);
  const free = (why: string) => {
    returnCaptive(state, held);
    o.situations = o.situations.filter((x) => x.id !== held.id);
    return why;
  };
  switch (s.kind) {
    case 'escape_attempt':
      if (optionId === 'guard') {
        if (balance(state, acct) < (s.amount ?? 0)) return 'The treasury could not cover a guard.';
        transfer(state, acct, WORLD, s.amount ?? 0, 'org_upkeep', 'Extra guard at the hideout');
        return `The extra guard caught ${c.name} halfway out of the ropes.`;
      }
      if (optionId === 'check' && !chance(state, 0.25)) {
        c.loyalty = clamp(c.loyalty - 8, 0, 100);
        return `You caught it in time. ${c.name} is tied up tighter now, and a little less sure of rescue.`;
      }
      if (optionId === 'ignore' && chance(state, 0.5)) return `It was nothing. ${c.name} is still there.`;
      o.heat = clamp(o.heat + 3, 0, 100);
      addNews(state, 'underworld', 'negative', `${c.name} escapes`, `${c.name} got out of your hideout and made it back to ${t?.name ?? 'their crew'}.`);
      return free(`${c.name} got away.`);
    case 'police_close':
      if (optionId === 'move') {
        if (balance(state, acct) < (s.amount ?? 0)) return 'The treasury could not cover the move.';
        transfer(state, acct, WORLD, s.amount ?? 0, 'org_upkeep', 'Moving a captive');
        held.startDay = state.day;
        o.heat = clamp(o.heat - 3, 0, 100);
        return `${c.name} was moved before dawn. The police found an empty building.`;
      }
      if (optionId === 'release') return free(`You let ${c.name} go. The police found nothing.`);
      if (chance(state, 0.55 * hideoutStats(o).police)) {
        o.heat = clamp(o.heat + 10, 0, 100);
        o.investigation = clamp(o.investigation + 20, 0, 100);
        const gone = loseMember(state, o, o.members.filter((m) => m.rank !== 'boss').map((m) => m.id), 'was arrested at the hideout');
        addNews(state, 'underworld', 'negative', 'Police raid your hideout', `${c.name} was freed. ${gone ?? ''}`);
        return free(`The police raided the hideout and freed ${c.name}. Case +20.${gone ? ` ${gone}` : ''}`);
      }
      return 'The cars stopped coming. You got lucky.';
    case 'family_visit':
      if (optionId === 'money') {
        transfer(state, WORLD, acct, s.amount ?? 0, 'org_income', `${c.name}'s family paid`);
        return free(`The family paid ${money(s.amount ?? 0)}. ${c.name} went home.`);
      }
      if (optionId === 'favor') {
        o.investigation = clamp(o.investigation - 12, 0, 100);
        return free(`A judge owes you now. The case against you drops. ${c.name} went home.`);
      }
      c.loyalty = clamp(c.loyalty - 10, 0, 100);
      return `You sent them away. ${c.name} heard, and stopped believing their crew is coming.`;
    case 'captive_deal':
      if (optionId === 'accept' && t) {
        (o.intel ??= {})[t.id] = true;
        const d = strongestDistrict(state, t.id);
        if (d) moveShare(state, d, o.id, t.id, 5);
        refreshTerritoryList(state, o);
        refreshTerritoryList(state, t);
        return free(`${c.name} talked, then got on a plane. You know everything about ${bossName(t)} now.`);
      }
      return 'No deal.';
    default:
      return '';
  }
}

/* ---------------- Revenge, moles, rogue crew, coalition ---------------- */

function weeklyStoryEvents(state: GameState, o: Organization): void {
  // An exiled boss comes back.
  for (const ex of [...(o.exiled ?? [])]) {
    if (state.day < ex.returnDay) continue;
    o.exiled = (o.exiled ?? []).filter((x) => x !== ex);
    const t = state.organizations[ex.orgId];
    newSituation(state, o, {
      kind: 'revenge',
      title: `${ex.name} is back`,
      body: `The boss you exiled came back to Miami with new people and one goal: you.`,
      options: [
        { id: 'fight', label: 'Meet them head-on', detail: 'Odds depend on your crew and influence. Win: influence +6. Lose: turf and maybe a member.' },
        { id: 'payoff', label: `Pay them to leave for good (${money(dollars(50000))})`, detail: 'Expensive, but final.' },
        { id: 'hide', label: 'Lay low', detail: 'Switch to a low profile. They take 6% of your strongest district.' },
      ],
      defaultOption: 'hide',
      orgId: t?.id,
      amount: dollars(50000),
      captive: pseudoCaptive(`exiled-${ex.orgId}`, ex.name),
      art: isFemaleName(ex.name) ? 'woman' : 'boss',
      scene: [
        'Months ago, you put them on a plane.',
        `Tonight, one of your lieutenants sends a blurry photo from a Brickell rooftop bar: ${ex.name}, laughing, new suit, new crew.`,
        'Next morning, a dead rose on your car. No note. It doesn\'t need one.',
        `${ex.name} isn't here for business. This is personal.`,
      ],
    });
  }
  // A turned captive was a double agent.
  for (const mole of [...(o.moles ?? [])]) {
    if (state.day < mole.revealDay) continue;
    o.moles = (o.moles ?? []).filter((x) => x !== mole);
    const m = o.members.find((x) => x.id === mole.memberId);
    const t = state.organizations[mole.orgId];
    if (!m || !t) continue;
    const d = DISTRICT_ORDER.filter((x) => shareOf(state, o.id, x) > 0).sort((a, b) => shareOf(state, o.id, b) - shareOf(state, o.id, a))[0];
    if (d) moveShare(state, d, t.id, o.id, 4);
    refreshTerritoryList(state, o);
    newSituation(state, o, {
      kind: 'mole',
      title: `${m.name} was never really yours`,
      body: `${m.name}, who switched sides from ${t.name}, has been feeding them your plans. ${d ? `It already cost you turf in ${DISTRICTS[d].name}.` : ''}`,
      options: [
        { id: 'confront', label: 'Confront them and throw them out', detail: `${m.name} leaves. Everyone else sees you handle it: loyalty +5.` },
        { id: 'feed', label: 'Feed them false information', detail: `60%: ${t.name} walks into your trap and you take 8% of their turf. 40%: they figure it out, case +10.` },
        { id: 'forgive', label: 'Give them a second chance', detail: `50% ${m.name} becomes truly loyal (loyalty 90). 50% it happens again.` },
      ],
      defaultOption: 'confront',
      orgId: t.id,
      memberId: m.id,
      art: isFemaleName(m.name) ? 'woman' : 'face',
      scene: [
        'An envelope with no name on it, slipped under your office door.',
        `Inside: photos of ${m.name} in a parked car, talking to someone from ${t.name}. Dated last week. And the week before.`,
        `Everything ${t.name} knew before you moved... now it makes sense.`,
        `${m.name} is downstairs right now, laughing with the rest of your crew.`,
      ],
    });
  }
  // A member grabs someone without asking.
  const busy = busyMembers(o);
  const hothead = o.members.find((m) => m.rank !== 'boss' && m.loyalty < 45 && !busy.has(m.id));
  const npcs = Object.values(state.organizations).filter((x) => x.controlledBy === 'npc' && !o.pacts[x.id] && x.members.some((m) => m.rank === 'associate'));
  if (hothead && npcs.length && !o.situations.some((x) => x.kind === 'rogue') && chance(state, 0.04)) {
    const t = pick(state, npcs);
    const victim = pick(state, t.members.filter((m) => m.rank === 'associate'));
    t.members = t.members.filter((m) => m.id !== victim.id);
    newSituation(state, o, {
      kind: 'rogue',
      title: `${hothead.name} grabbed someone without asking`,
      body: `${hothead.name} took ${victim.name}, an associate of ${t.name}, on their own. ${t.name} thinks you ordered it.`,
      options: [
        { id: 'back', label: 'Back them up', detail: `You hold ${victim.name} now. ${hothead.name}'s loyalty +15. Relations with ${t.name} −20.` },
        { id: 'release', label: `Make them let ${victim.name} go`, detail: `${hothead.name}'s loyalty −15. Relations −5.` },
        { id: 'expel', label: `Throw ${hothead.name} out`, detail: `${victim.name} goes home. Relations +5. Everyone else learns who's in charge: loyalty +3.` },
      ],
      defaultOption: 'release',
      orgId: t.id,
      memberId: hothead.id,
      captive: { ...victim },
      art: 'warehouse',
      scene: [
        'You find out the way bosses never want to find out: from a rival.',
        `${bossName(t)}'s message is short: "Your people took ${victim.name}. Explain."`,
        `You call ${hothead.name}. A long pause. Then: "They disrespected us. I handled it."`,
        `${victim.name} is in the back of ${hothead.name}'s car right now, waiting to hear what you decide.`,
      ],
    });
  }
}

function resolveStoryEvent(state: GameState, o: Organization, s: Situation, optionId: string): ActionResult {
  const acct = orgAccount(o.id);
  const t = s.orgId ? state.organizations[s.orgId] : null;
  const m = s.memberId ? o.members.find((x) => x.id === s.memberId) : undefined;
  switch (s.kind) {
    case 'revenge': {
      const name = s.captive?.name ?? 'They';
      if (optionId === 'payoff') {
        if (balance(state, acct) < (s.amount ?? 0)) return fail(`The treasury needs ${money(s.amount ?? 0)}.`);
        transfer(state, acct, WORLD, s.amount ?? 0, 'org_upkeep', `Paid ${name} to leave`);
        return ok(`${name} took the money and left. For good, this time.`);
      }
      if (optionId === 'fight') {
        const busy = busyMembers(o);
        const team = o.members.filter((x) => x.rank !== 'boss' && !busy.has(x.id)).sort((a, b) => b.skill - a.skill).slice(0, 3);
        const skill = team.length ? team.reduce((a, x) => a + x.skill, 0) / team.length : 30;
        if (chance(state, clamp(0.25 + skill / 200 + o.influence / 300, 0.15, 0.85))) {
          o.influence = clamp(o.influence + 6, 0, 100);
          o.heat = clamp(o.heat + 6, 0, 100);
          return ok(`You met ${name} head-on and won. They're gone, and everyone in Miami heard about it. Influence +6.`);
        }
        const d = strongestDistrict(state, o.id);
        if (d && t) moveShare(state, d, t.id, o.id, 8);
        refreshTerritoryList(state, o);
        const gone = loseMember(state, o, team.map((x) => x.id), 'was arrested after the fight');
        o.heat = clamp(o.heat + 10, 0, 100);
        return ok(`${name} won this round.${d ? ` You lost 8% of ${DISTRICTS[d].name}.` : ''}${gone ? ` ${gone}` : ''}`);
      }
      o.posture = 'low';
      const d = strongestDistrict(state, o.id);
      if (d && t) moveShare(state, d, t.id, o.id, 6);
      refreshTerritoryList(state, o);
      return ok(`You laid low. ${name} took ${d ? `6% of ${DISTRICTS[d].name}` : 'some turf'} and lost interest.`);
    }
    case 'mole': {
      if (!m) return ok('They already left.');
      if (optionId === 'feed' && t) {
        if (chance(state, 0.6)) {
          const d = strongestDistrict(state, t.id);
          const got = d ? moveShare(state, d, o.id, t.id, 8) : 0;
          refreshTerritoryList(state, o);
          refreshTerritoryList(state, t);
          o.members = o.members.filter((x) => x.id !== m.id);
          return ok(`${t.name} walked right into it. You took ${Math.round(got)}%${d ? ` of ${DISTRICTS[d].name}` : ''}. ${m.name} vanished the same night.`);
        }
        o.investigation = clamp(o.investigation + 10, 0, 100);
        o.members = o.members.filter((x) => x.id !== m.id);
        return ok(`${m.name} figured it out and ran, and took what they knew to the police. Case +10.`);
      }
      if (optionId === 'forgive') {
        if (chance(state, 0.5)) {
          m.loyalty = 90;
          return ok(`${m.name} broke down and swore loyalty. This time it seems real.`);
        }
        (o.moles ??= []).push({ memberId: m.id, orgId: s.orgId ?? '', revealDay: state.day + randInt(state, 20, 45) });
        return ok(`${m.name} thanked you. Whether they meant it, time will tell.`);
      }
      o.members = o.members.filter((x) => x.id !== m.id);
      for (const x of o.members) if (x.rank !== 'boss') x.loyalty = clamp(x.loyalty + 5, 0, 100);
      return ok(`You threw ${m.name} out in front of everyone. Nobody will try that again soon.`);
    }
    case 'rogue': {
      const victim = s.captive;
      if (!t || !victim) return ok('It sorted itself out.');
      if (optionId === 'back' && m) {
        m.loyalty = clamp(m.loyalty + 15, 0, 100);
        changeRelation(state, o, t.id, -20);
        createHostageScene(state, o, t, victim, m.name);
        const h = o.situations[o.situations.length - 1];
        h.seen = true;
        return ok(`You backed ${m.name}. ${victim.name} is in your hideout now.`);
      }
      t.members.push({ ...victim });
      if (optionId === 'expel' && m) {
        o.members = o.members.filter((x) => x.id !== m.id);
        for (const x of o.members) if (x.rank !== 'boss') x.loyalty = clamp(x.loyalty + 3, 0, 100);
        changeRelation(state, o, t.id, 5);
        return ok(`${m.name} is out. ${victim.name} went home. ${t.name} accepts it was not your order.`);
      }
      if (m) m.loyalty = clamp(m.loyalty - 15, 0, 100);
      changeRelation(state, o, t.id, -5);
      return ok(`${victim.name} was let go. ${m?.name ?? 'Your member'} is not happy about it.`);
    }
    case 'coalition': {
      const others = Object.values(state.organizations).filter((x) => x.controlledBy === 'npc' && relationOf(o, x.id) <= -50);
      if (optionId === 'prepare') {
        if (balance(state, acct) < dollars(20000)) return fail(`The treasury needs ${money(dollars(20000))}.`);
        transfer(state, acct, WORLD, dollars(20000), 'org_upkeep', 'Preparing for war');
        for (let i = 0; i < 2; i++) o.members.push({ id: `pm-war-${state.counters.op}-${i}-${randInt(state, 100, 999)}`, name: `${pick(state, FIRST_NAMES)} ${pick(state, LAST_NAMES)}`, rank: 'associate', loyalty: randInt(state, 60, 80), skill: randInt(state, 45, 65), weeklyCut: dollars(600) });
        return ok('Two new associates join. You are ready for what is coming.');
      }
      if (optionId === 'negotiate') {
        if (balance(state, acct) < dollars(60000)) return fail(`The treasury needs ${money(dollars(60000))}.`);
        transfer(state, acct, WORLD, dollars(60000), 'org_upkeep', 'Peace offering to the coalition');
        for (const x of others) changeRelation(state, o, x.id, -20 - relationOf(o, x.id));
        o.coalitionUntil = state.day;
        return ok('The coalition takes your money and stands down. For now.');
      }
      return ok('Let them come.');
    }
    default:
      return fail('Unknown event.');
  }
}

function startCoalition(state: GameState, o: Organization, beaten: Organization): void {
  const others = Object.values(state.organizations).filter((x) => x.controlledBy === 'npc' && x.id !== beaten.id);
  if (!others.length) return;
  for (const x of others) {
    delete o.pacts[x.id];
    changeRelation(state, o, x.id, -65 - relationOf(o, x.id));
  }
  o.coalitionUntil = state.day + 70;
  newSituation(state, o, {
    kind: 'coalition',
    title: 'The other crews unite against you',
    body: `After what happened to ${beaten.name}, ${others.map((x) => x.name).join(' and ')} have joined forces. For the next ten weeks they will push hard on your turf and your people.`,
    options: [
      { id: 'prepare', label: `Prepare for war (${money(dollars(20000))})`, detail: 'Two new associates join right away.' },
      { id: 'negotiate', label: `Send a peace offering (${money(dollars(60000))})`, detail: 'They stand down. Relations go back to −20.' },
      { id: 'ignore', label: 'Let them come', detail: 'Nothing now. Expect pressure.' },
    ],
    defaultOption: 'ignore',
    art: 'swap',
    scene: [
      `Word travels fast. By the weekend everyone knows what you did to ${beaten.name}.`,
      'A meeting nobody invited you to: a private room on a yacht off Fisher Island.',
      `${others.map((x) => x.leader !== 'Unknown' ? x.leader : `the head of ${x.name}`).join(' and ')} shake hands for the first time in years.`,
      'One thing on the agenda. You.',
    ],
  });
}

/** Rescue odds for a member_taken situation right now (0..1), or null if not enough free members. */
export function rescueChance(state: GameState, s: Situation): number | null {
  const o = playerOrganization(state);
  if (!o) return null;
  const busy = busyMembers(o);
  const team = o.members.filter((x) => x.rank !== 'boss' && !busy.has(x.id)).sort((a, b) => b.skill - a.skill).slice(0, 3);
  if (team.length < 2) return null;
  const skill = team.reduce((a, x) => a + x.skill, 0) / team.length;
  const t = s.orgId ? state.organizations[s.orgId] : null;
  return clamp(0.2 + (skill / 100) * 0.55 + team.length * 0.04 - (t?.influence ?? 40) / 300, 0.1, 0.85);
}

export function markSceneSeen(state: GameState, situationId: string): void {
  const s = playerOrganization(state)?.situations.find((x) => x.id === situationId);
  if (s) s.seen = true;
}

/** Return a captive to the organization they came from. */
function returnCaptive(state: GameState, s: Situation): void {
  const t = s.orgId ? state.organizations[s.orgId] : null;
  if (t && s.captive) t.members.push({ ...s.captive });
}

export function resolveSituation(state: GameState, situationId: string, optionId: string): ActionResult {
  const o = playerOrganization(state);
  const s = o?.situations.find((x) => x.id === situationId);
  if (!o || !s) return fail('That situation has passed.');
  const m = s.memberId ? o.members.find((x) => x.id === s.memberId) : undefined;
  const acct = orgAccount(o.id);
  let msg = '';
  if (s.kind === 'escape_attempt' || s.kind === 'police_close' || s.kind === 'family_visit' || s.kind === 'captive_deal') {
    msg = resolveCaptiveEvent(state, o, s, optionId);
    o.situations = o.situations.filter((x) => x.id !== s.id);
    return ok(msg);
  }
  if (s.kind === 'revenge' || s.kind === 'mole' || s.kind === 'rogue' || s.kind === 'coalition') {
    const r = resolveStoryEvent(state, o, s, optionId);
    if (r.ok) o.situations = o.situations.filter((x) => x.id !== s.id);
    return r;
  }
  switch (s.kind) {
    case 'demand_cut':
      if (!m) break;
      if (optionId === 'agree') {
        m.weeklyCut = Math.round(m.weeklyCut * 1.5);
        m.loyalty = clamp(m.loyalty + 25, 0, 100);
        msg = `${m.name}'s cut is now ${money(m.weeklyCut)} a week.`;
      } else {
        m.loyalty = clamp(m.loyalty - 20, 0, 100);
        if (chance(state, 0.35)) {
          o.members = o.members.filter((x) => x.id !== m.id);
          o.influence = clamp(o.influence - 4, 0, 100);
          const rival = pick(state, Object.values(state.organizations).filter((x) => x.controlledBy === 'npc'));
          if (rival) rival.influence = clamp(rival.influence + 3, 0, 100);
          msg = `${m.name} walked out${rival ? ` and joined ${rival.name}` : ''}. Influence −4.`;
          addNews(state, 'underworld', 'negative', `${m.name} defects`, msg);
        } else msg = `${m.name} backs down, unhappy.`;
      }
      break;
    case 'investigation_target':
      if (optionId === 'defend') {
        if (balance(state, acct) < (s.amount ?? 0)) return fail(`The treasury needs ${money(s.amount ?? 0)}.`);
        transfer(state, acct, WORLD, s.amount ?? 0, 'org_upkeep', `Legal defense for ${m?.name ?? 'a member'}`);
        o.investigation = clamp(o.investigation - 15, 0, 100);
        if (m) m.loyalty = clamp(m.loyalty + 15, 0, 100);
        msg = 'The defense holds. The case slows down.';
      } else {
        if (m) o.members = o.members.filter((x) => x.id !== m.id);
        o.investigation = clamp(o.investigation - 30, 0, 100);
        for (const x of o.members) if (x.rank !== 'boss') x.loyalty = clamp(x.loyalty - 10, 0, 100);
        msg = `${m?.name ?? 'They'} took the fall. The case loses momentum, but your people noticed.`;
      }
      break;
    case 'rival_offer':
      if (!s.orgId) break;
      if (optionId === 'accept') {
        if (balance(state, acct) < (s.amount ?? 0)) return fail(`The treasury needs ${money(s.amount ?? 0)}.`);
        transfer(state, acct, WORLD, s.amount ?? 0, 'org_upkeep', `Truce payment to ${state.organizations[s.orgId]?.name}`);
        changeRelation(state, o, s.orgId, 30);
        o.pacts[s.orgId] = 'truce';
        msg = `Truce agreed with ${state.organizations[s.orgId]?.name}.`;
      } else {
        changeRelation(state, o, s.orgId, -10);
        msg = 'Offer declined.';
      }
      break;
    case 'opportunity':
      if (optionId === 'take') {
        if (chance(state, 0.55)) {
          transfer(state, WORLD, acct, s.amount ?? 0, 'org_income', 'A risky opportunity paid off');
          o.influence = clamp(o.influence + 5, 0, 100);
          msg = `It paid off: ${money(s.amount ?? 0)} into the treasury.`;
        } else {
          o.heat = clamp(o.heat + 15, 0, 100);
          msg = 'It went bad. Heat +15.';
        }
      } else msg = 'You passed.';
      break;
    case 'hostage_held': {
      const t = s.orgId ? state.organizations[s.orgId] : null;
      const c = s.captive;
      if (!t || !c) break;
      if (optionId === 'interrogate') return interrogate(state, o, s);
      if (optionId === 'ransom') {
        transfer(state, WORLD, acct, s.amount ?? 0, 'org_income', `Ransom from ${t.name}`);
        returnCaptive(state, s);
        changeRelation(state, o, t.id, -10);
        o.influence = clamp(o.influence + 3, 0, 100);
        msg = `${t.name} paid ${money(s.amount ?? 0)}. ${c.name} was handed back.`;
      } else if (optionId === 'turf' && s.district) {
        const got = moveShare(state, s.district, o.id, t.id, Math.min(12, shareOf(state, t.id, s.district)));
        returnCaptive(state, s);
        changeRelation(state, o, t.id, -15);
        refreshTerritoryList(state, o);
        refreshTerritoryList(state, t);
        msg = `${t.name} gave up ${Math.round(got)}% of ${DISTRICTS[s.district].name} to get ${c.name} back.`;
      } else if (optionId === 'flip') {
        if (chance(state, flipChance(c))) {
          o.members.push({ ...c, id: `pm-flip-${state.counters.op}-${randInt(state, 100, 999)}`, rank: 'lieutenant', loyalty: randInt(state, 45, 65), weeklyCut: dollars(1500) });
          t.influence = clamp(t.influence - 3, 0, 100);
          changeRelation(state, o, t.id, -15);
          msg = `${c.name} switched sides and joined you as a lieutenant ($1,500 a week).`;
          if (chance(state, c.personality === 'smart' ? 0.4 : 0.2)) (o.moles ??= []).push({ memberId: o.members[o.members.length - 1].id, orgId: t.id, revealDay: state.day + randInt(state, 14, 40) });
          addNews(state, 'underworld', 'positive', `${c.name} defects from ${t.name}`, `A senior figure has changed sides. ${t.name} is shaken.`);
        } else {
          returnCaptive(state, s);
          changeRelation(state, o, t.id, -10);
          o.heat = clamp(o.heat + 4, 0, 100);
          msg = `${c.name} refused and slipped away back to ${t.name}.`;
        }
      } else {
        returnCaptive(state, s);
        changeRelation(state, o, t.id, 25);
        o.heat = clamp(o.heat - 5, 0, 100);
        msg = `You let ${c.name} go. ${t.name} noticed the restraint.`;
      }
      break;
    }
    case 'member_taken': {
      const t = s.orgId ? state.organizations[s.orgId] : null;
      const c = s.captive;
      if (!c) break;
      const home = (loyaltyGain: number) => o.members.push({ ...c, loyalty: clamp(c.loyalty + loyaltyGain, 0, 100) });
      if (optionId === 'pay') {
        if (balance(state, acct) < (s.amount ?? 0)) return fail(`The treasury needs ${money(s.amount ?? 0)}.`);
        transfer(state, acct, WORLD, s.amount ?? 0, 'org_upkeep', `Ransom paid to ${t?.name ?? 'a rival'}`);
        home(15);
        msg = `You paid. ${c.name} is back.`;
      } else if (optionId === 'turf' && s.district && t) {
        const lost = moveShare(state, s.district, t.id, o.id, Math.min(10, shareOf(state, o.id, s.district)));
        home(10);
        refreshTerritoryList(state, o);
        refreshTerritoryList(state, t);
        msg = `${t.name} took ${Math.round(lost)}% of ${DISTRICTS[s.district].name}. ${c.name} is back.`;
      } else if (optionId === 'rescue') {
        const busy = busyMembers(o);
        const team = o.members.filter((x) => x.rank !== 'boss' && !busy.has(x.id)).sort((a, b) => b.skill - a.skill).slice(0, 3);
        if (team.length < 2) return fail('You need at least 2 members who are not on another operation.');
        const skill = team.reduce((a, x) => a + x.skill, 0) / team.length;
        const p = clamp(0.2 + (skill / 100) * 0.55 + team.length * 0.04 - (t?.influence ?? 40) / 300, 0.1, 0.85);
        if (t) changeRelation(state, o, t.id, -15);
        if (chance(state, p)) {
          home(25);
          o.heat = clamp(o.heat + 6, 0, 100);
          o.influence = clamp(o.influence + 3, 0, 100);
          team.forEach((x) => (x.loyalty = clamp(x.loyalty + 5, 0, 100)));
          msg = `${team.map((x) => x.name).join(' and ')} brought ${c.name} home. Influence +3.`;
          addNews(state, 'underworld', 'positive', `${c.name} is back`, `A rescue crew got them out from under ${t?.name ?? 'a rival'}.`);
        } else {
          o.heat = clamp(o.heat + 10, 0, 100);
          for (const x of o.members) if (x.rank !== 'boss') x.loyalty = clamp(x.loyalty - 6, 0, 100);
          const gone = chance(state, 0.4) ? loseMember(state, o, team.map((x) => x.id), 'was arrested after the rescue went wrong') : null;
          msg = `The rescue failed and ${c.name} is gone for good.${gone ? ` ${gone}` : ''}`;
          addNews(state, 'underworld', 'negative', 'Rescue attempt fails', msg);
        }
      } else {
        for (const x of o.members) if (x.rank !== 'boss') x.loyalty = clamp(x.loyalty - 8, 0, 100);
        if (t) t.influence = clamp(t.influence + 2, 0, 100);
        msg = `You refused. ${c.name} was cut loose and left Miami. Your people are uneasy.`;
      }
      break;
    }
    case 'ceo_held': {
      const r = s.rivalId ? state.rivals[s.rivalId] : null;
      if (!r) break;
      if (optionId === 'stake') {
        const stake = Math.max(0, Math.min(0.2, MAX_STAKE_HELD - r.playerStake));
        r.playerStake = Math.round((r.playerStake + stake) * 1000) / 1000;
        o.heat = clamp(o.heat + 6, 0, 100);
        msg = `${r.ceo} signed. You now own ${pct(r.playerStake)} of ${r.name}.`;
        addNews(state, 'finance', 'neutral', `${r.name} shares change hands`, `An unusual private transfer gives ${state.player.name} ${pct(r.playerStake)} of the company.`, { rivalId: r.id });
      } else if (optionId === 'backoff') {
        r.baseRevenue = Math.round(r.baseRevenue * 0.88);
        r.momentum = clamp(r.momentum - 0.25, -0.35, 0.35);
        r.priceCut = 0;
        msg = `${r.ceo} agreed. ${r.name} is pulling back.`;
      } else if (optionId === 'ransom') {
        transfer(state, WORLD, acct, s.amount ?? 0, 'org_income', `Ransom for ${r.ceo}`);
        o.heat = clamp(o.heat + 4, 0, 100);
        msg = `The family paid ${money(s.amount ?? 0)}. ${r.ceo} is home.`;
      } else {
        o.heat = clamp(o.heat - 4, 0, 100);
        msg = `You let ${r.ceo} go.`;
      }
      if (optionId !== 'release' && chance(state, 0.25)) {
        state.player.reputation = clamp(state.player.reputation - 4, 0, 100);
        msg += ' Whispers connect your name to it. Reputation −4.';
      }
      addNews(state, 'competitor', 'neutral', `${r.ceo} turns up safe`, 'The executive is back and refuses to talk about where they were.', { rivalId: r.id });
      break;
    }
    case 'boss_held': {
      const t = s.orgId ? state.organizations[s.orgId] : null;
      if (!t) break;
      const old = bossName(t);
      if (optionId === 'takeover') {
        let gained = 0;
        for (const d of DISTRICT_ORDER) {
          const share = shareOf(state, t.id, d);
          if (share > 0) gained += moveShare(state, d, o.id, t.id, share * 0.6);
        }
        const joiners = t.members.filter((_, i) => i % 2 === 0);
        t.members = t.members.filter((m) => !joiners.includes(m));
        for (const m of joiners) o.members.push({ ...m, id: `pm-${m.id}-${state.counters.op}`, rank: m.rank === 'underboss' ? 'lieutenant' : 'associate', loyalty: randInt(state, 35, 55), weeklyCut: dollars(m.rank === 'associate' ? 500 : 1200) });
        t.influence = clamp(t.influence - 35, 0, 100);
        t.leader = `${pick(state, FIRST_NAMES)} ${pick(state, LAST_NAMES)}`;
        o.heat = clamp(o.heat + 15, 0, 100);
        o.investigation = clamp(o.investigation + 15, 0, 100);
        o.influence = clamp(o.influence + 8, 0, 100);
        refreshTerritoryList(state, o);
        refreshTerritoryList(state, t);
        msg = `${t.name} collapses. You took ${Math.round(gained)} turf points and ${joiners.length} of their people.`;
        addNews(state, 'underworld', 'positive', `${t.name} broken`, `With ${old} gone, ${o.name} takes most of what they had.`);
        startCoalition(state, o, t);
      } else if (optionId === 'puppet') {
        const tribute = Math.round((s.amount ?? 0) / 2);
        transfer(state, WORLD, acct, tribute, 'org_income', `Tribute from ${t.name}`);
        changeRelation(state, o, t.id, 40 - relationOf(o, t.id));
        o.pacts[t.id] = 'alliance';
        msg = `${old} agreed. ${t.name} is now your ally and paid ${money(tribute)}.`;
      } else if (optionId === 'ransom') {
        transfer(state, WORLD, acct, s.amount ?? 0, 'org_income', `Ransom for ${old}`);
        o.influence = clamp(o.influence + 5, 0, 100);
        msg = `${t.name} paid ${money(s.amount ?? 0)} to get ${old} back.`;
      } else {
        for (const d of DISTRICT_ORDER) {
          const share = shareOf(state, t.id, d);
          if (share > 0) setShare(state, t.id, d, share * 0.67);
        }
        t.influence = clamp(t.influence - 20, 0, 100);
        t.leader = `${pick(state, FIRST_NAMES)} ${pick(state, LAST_NAMES)}`;
        changeRelation(state, o, t.id, 30);
        refreshTerritoryList(state, t);
        msg = `${old} left Miami. ${bossName(t)} now runs a weaker ${t.name}.`;
        (o.exiled ??= []).push({ name: old, orgId: t.id, returnDay: state.day + randInt(state, 60, 120) });
        addNews(state, 'underworld', 'neutral', `${old} leaves Miami`, `${t.name} has new leadership and a third of its turf is up for grabs.`);
      }
      break;
    }
    case 'swap_offer':
      msg = resolveSwap(state, o, s, optionId);
      break;
    case 'exec_taken': {
      const e = s.captiveExec;
      const t = s.orgId ? state.organizations[s.orgId] : null;
      if (!e) break;
      const home = (gain: number) => state.executives.push({ ...e, loyalty: clamp(e.loyalty + gain, 0, 100) });
      if (optionId === 'pay') {
        if (balance(state, PLAYER) < (s.amount ?? 0)) return fail(`You need ${money(s.amount ?? 0)} in personal cash.`);
        transfer(state, PLAYER, WORLD, s.amount ?? 0, 'event', `Ransom paid for ${e.name}`);
        home(15);
        msg = `${e.name} is back at work.`;
      } else if (optionId === 'rescue') {
        const p = rescueChance(state, s);
        if (p === null) return fail('You need at least 2 organization members who are not on another operation.');
        if (t) changeRelation(state, o, t.id, -15);
        if (chance(state, p)) {
          home(20);
          o.heat = clamp(o.heat + 6, 0, 100);
          msg = `Your crew got ${e.name} out. They never ask how you managed it.`;
        } else {
          o.heat = clamp(o.heat + 10, 0, 100);
          msg = `The rescue failed. ${e.name} was released days later and resigned.`;
        }
      } else if (optionId === 'police') {
        o.heat = clamp(o.heat - 10, 0, 100);
        o.investigation = clamp(o.investigation + 12, 0, 100);
        if (t) changeRelation(state, o, t.id, -25);
        if (chance(state, 0.7)) {
          home(5);
          msg = `Police found ${e.name}. Detectives now have questions about you too.`;
        } else msg = `Police never found the place. ${e.name} was let go a week later and resigned.`;
      } else {
        state.player.reputation = clamp(state.player.reputation - 3, 0, 100);
        msg = `${e.name} was released, quit, and left Miami.`;
      }
      break;
    }
    case 'defector':
      break;
  }
  o.situations = o.situations.filter((x) => x.id !== s.id);
  return ok(msg || 'Done.');
}

/* ------------------------------------------------------------------ */
/* Weekly                                                              */
/* ------------------------------------------------------------------ */

function npcWeekly(state: GameState, npc: Organization, player: Organization | null): void {
  const def = NPC_ORGS.find((d) => d.id === npc.id);
  const aggression = def?.aggression ?? 0.3;
  npc.influence = clamp(npc.influence + gaussian(state) * 0.6 + (totalTurf(state, npc.id) / 4 - npc.influence) * 0.03, 5, 95);
  npc.heat = clamp(npc.heat + gaussian(state) * 1.2 - 0.2, 0, 100);
  // Expand into open turf in or near their districts.
  if (chance(state, 0.45)) {
    const own = DISTRICT_ORDER.filter((d) => shareOf(state, npc.id, d) > 0 && unclaimed(state, d) > 2);
    const pool = own.length ? own : DISTRICT_ORDER.filter((d) => unclaimed(state, d) > 10);
    if (pool.length) moveShare(state, pick(state, pool), npc.id, null, randInt(state, 2, 5));
  }
  if (!player) {
    refreshTerritoryList(state, npc);
    return;
  }
  // Relations slowly drift back toward neutral.
  const rel = relationOf(player, npc.id);
  if (rel < 0) changeRelation(state, player, npc.id, 1);
  if (player.pacts[npc.id]) {
    refreshTerritoryList(state, npc);
    return;
  }
  const war = atWar(player, npc.id) || (player.coalitionUntil ?? 0) > state.day;
  const contested = DISTRICT_ORDER.filter((d) => shareOf(state, player.id, d) > 0 && (shareOf(state, npc.id, d) > 0 || war));
  if (contested.length && chance(state, war ? 0.6 : aggression * 0.35)) {
    const d = pick(state, contested);
    const took = moveShare(state, d, npc.id, player.id, randInt(state, 3, war ? 10 : 6));
    if (took > 0) {
      changeRelation(state, player, npc.id, -5);
      addNews(state, 'underworld', 'negative', `${npc.name} pushes into your turf`, `You lost ${Math.round(took)}% of ${DISTRICTS[d].name}. You hold ${Math.round(shareOf(state, player.id, d))}% there now.`);
      // In open conflict they may hit one of your legitimate businesses in that district.
      if (war && chance(state, 0.35)) {
        const target = playerCompanies(state).find((c) => companyDistricts(state, c).includes(d));
        if (target) {
          state.counters.modifier++;
          state.modifiers.push({ id: `m${state.counters.modifier}`, kind: 'demand', district: d, industry: target.industry, companyId: target.id, mult: 0.8, untilDay: state.day + 10, label: `Trouble from ${npc.name}` });
          addNews(state, 'underworld', 'negative', `${target.name} caught up in the conflict`, `Customers are staying away for now (−20% demand for 10 days).`, { companyId: target.id });
        }
      }
    }
  }
  // In open conflict they may grab one of your people.
  const cooled = state.day - (player.lastTakenDay ?? -999) >= 45;
  if (war && cooled && chance(state, 0.12) && !player.situations.some((x) => x.kind === 'member_taken')) {
    const busy = busyMembers(player);
    const targets = player.members.filter((m) => m.rank !== 'boss' && !busy.has(m.id));
    if (targets.length >= 2) {
      const m = pick(state, targets);
      player.members = player.members.filter((x) => x.id !== m.id);
      createMemberTakenScene(state, player, npc, m);
      player.lastTakenDay = state.day;
      addNews(state, 'underworld', 'negative', `${npc.name} takes ${m.name}`, `One of your people is being held. A decision is waiting in the Underworld tab.`);
    }
  }
  // ...or one of your company executives.
  if (war && state.executives.length && chance(state, 0.07) && !player.situations.some((x) => x.kind === 'exec_taken')) {
    const e = pick(state, state.executives);
    state.executives = state.executives.filter((x) => x.id !== e.id);
    createExecTakenScene(state, player, npc, e);
    addNews(state, 'underworld', 'negative', `Your ${e.role.toUpperCase()} is missing`, `${e.name} never made it home. A decision is waiting in the Underworld tab.`);
  }
  refreshTerritoryList(state, npc);
}

function raid(state: GameState, o: Organization): void {
  const acct = orgAccount(o.id);
  const seized = Math.round(Math.max(0, balance(state, acct)) * 0.3);
  if (seized > 0) transfer(state, acct, WORLD, seized, 'event', 'Assets seized in raid');
  const gone: string[] = [];
  for (let i = 0; i < 2; i++) {
    const g = loseMember(state, o, o.members.filter((m) => m.rank !== 'boss').map((m) => m.id), 'was arrested');
    if (g) gone.push(g);
  }
  o.influence = clamp(o.influence - 10, 0, 100);
  for (const d of DISTRICT_ORDER) setShare(state, o.id, d, shareOf(state, o.id, d) * 0.8);
  o.heat = 40;
  o.investigation = 0;
  o.operations = [];
  state.player.reputation = clamp(state.player.reputation - 6, 0, 100);
  refreshTerritoryList(state, o);
  addNews(state, 'underworld', 'negative', `Raid on ${o.name}`, `A fictional task force closed its case. ${money(seized)} seized, a fifth of your turf lost. ${gone.join(' ')} Your public reputation suffered too.`);
}

export function simulateOrganizationsWeekly(state: GameState): void {
  const player = playerOrganization(state);
  for (const npc of Object.values(state.organizations)) if (npc.controlledBy === 'npc') npcWeekly(state, npc, player);
  if (!player) return;
  const o = player;
  const acct = orgAccount(o.id);
  const income = Math.round(weeklyOrgIncome(state, o) * (0.85 + nextRandom(state) * 0.3));
  transfer(state, WORLD, acct, income, 'org_income', `${o.name} weekly take from turf`);
  const upkeep = weeklyOrgUpkeep(o);
  const treasury = balance(state, acct);
  if (treasury >= upkeep) {
    transfer(state, acct, WORLD, upkeep, 'org_upkeep', `${o.name} member cuts`);
    for (const m of o.members) m.loyalty = clamp(m.loyalty + 0.3, 0, 100);
  } else {
    transfer(state, acct, WORLD, Math.max(0, treasury), 'org_upkeep', `${o.name} partial member cuts`);
    for (const m of o.members) if (m.rank !== 'boss') m.loyalty = clamp(m.loyalty - 6, 0, 100);
    addNews(state, 'underworld', 'negative', `${o.name} cannot pay its people`, 'Members went unpaid this week. Loyalty is slipping.');
  }
  const turf = totalTurf(state, o.id);
  o.heat = clamp(o.heat + (o.posture === 'low' ? -2.5 : 0.2 + turf * 0.008) + gaussian(state) * 0.4, 0, 100);
  o.influence = clamp(o.influence + (Math.min(95, 5 + turf / 4) - o.influence) * 0.1, 0, 100);
  if (o.heat > 60) state.player.reputation = clamp(state.player.reputation - 0.5, 0, 100);
  // The case builds with heat and fades when things are quiet.
  o.investigation = clamp(o.investigation + (o.heat > 35 ? (o.heat - 35) / 5 : o.heat < 25 ? -3 : 0), 0, 100);
  if (o.investigation >= 100) raid(state, o);
  // Disloyal members walk away.
  for (const m of [...o.members]) {
    if (m.rank !== 'boss' && m.loyalty < 20 && chance(state, 0.25)) {
      o.members = o.members.filter((x) => x.id !== m.id);
      addNews(state, 'underworld', 'negative', `${m.name} leaves ${o.name}`, 'Unpaid and disillusioned, a member has walked away.');
    }
  }
  weeklyStoryEvents(state, o);
  // Expired decisions resolve with their default.
  for (const s of [...o.situations]) if (s.expiresDay <= state.day) resolveSituation(state, s.id, s.defaultOption);
  maybeCreateSituation(state, o);
  refreshTerritoryList(state, o);
}
