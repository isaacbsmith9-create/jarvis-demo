import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../src/data/scenarios/scenarios';
import { closeBranch, foundCompany, hireEmployee, openBranch, quoteFounding, relocateBranch, updateSettings } from '../src/simulation/companies/companies';
import { buyBusiness, listedBusinesses } from '../src/simulation/companies/market';
import { buyStake, sellStake } from '../src/simulation/competitors/investments';
import { hasManager } from '../src/simulation/employees/employees';
import { fireExecutive, hireExecutive } from '../src/simulation/executives/executives';
import { LEDGER_WINDOW, ledgerConfig } from '../src/simulation/finance/ledger';
import { foundOrganization, launchOperation, simulateOrganizationsWeekly, upgradeHideout, playerOrganization, proposeAlliance, proposeTruce, quoteOperation, resolveSituation, sendGift, shareOf } from '../src/simulation/organizations/organizations';
import { advanceDays } from '../src/simulation/engine';
import { balanceSheet, netWorth } from '../src/simulation/finance/valuation';
import { buyProperty, rentOut, sellProperty } from '../src/simulation/properties/propertyActions';
import { createNewGame, SCHEMA_VERSION } from '../src/simulation/newGame';
import type { GameState } from '../src/types/core';
import { validateState } from '../src/persistence/schema';
import { takeLoan } from '../src/simulation/finance/loans';

function totalBalances(s: GameState): number {
  return Object.values(s.balances).reduce((a, b) => a + b, 0);
}

/** Net money that entered the simulation from the outside world, per the ledger. */
function externalInflow(s: GameState): number {
  let n = 0;
  for (const tx of s.ledger.entries) {
    if (tx.from === 'world') n += tx.amount;
    if (tx.to === 'world') n -= tx.amount;
  }
  return n;
}

describe('new game', () => {
  it.each(SCENARIOS.map((s) => s.id))('creates scenario %s', (id) => {
    const s = createNewGame({ playerName: 'Test', scenarioId: id, seed: 'abc' });
    expect(s.player.scenarioId).toBe(id);
    expect(Number.isFinite(netWorth(s))).toBe(true);
    expect(totalBalances(s)).toBe(externalInflow(s));
  });

  it('fallen executive starts with negative net worth from explicit liabilities', () => {
    const s = createNewGame({ playerName: 'T', scenarioId: 'fallen', seed: 'x' });
    const bs = balanceSheet(s);
    expect(bs.loans).toBe(44400000);
    expect(bs.netWorth).toBeLessThan(0);
  });
});

describe('ledger', () => {
  it.each(SCENARIOS.map((s) => s.id))('conserves money over 300 days (%s)', (id) => {
    ledgerConfig.window = 1e9; // keep every entry so the whole history can be audited
    try {
      const s = createNewGame({ playerName: 'Test', scenarioId: id, seed: 'conserve' });
      advanceDays(s, 300);
      expect(s.ledger.archived.count).toBe(0);
      expect(totalBalances(s)).toBe(externalInflow(s));
      for (const v of Object.values(s.balances)) expect(Number.isInteger(v)).toBe(true);
    } finally {
      ledgerConfig.window = LEDGER_WINDOW;
    }
  });
});

describe('Alpha 0.2 systems', () => {
  function richCompany() {
    const s = createNewGame({ playerName: 'B', scenarioId: 'investor', seed: 'branches' });
    const plan = { subtype: 'convenience' as const, locationId: 'lh-07', locationMode: 'lease' as const };
    const c = s.companies[foundCompany(s, 'Esq', plan, quoteFounding(s, plan).recommended + 5000000).id!];
    return { s, c };
  }

  it('opens, staffs, moves and closes a second location', () => {
    const { s, c } = richCompany();
    const spot = Object.values(s.properties).find((p) => p.type === 'retail' && p.forLease && p.use.kind === 'vacant' && p.id !== 'lh-07')!;
    const res = openBranch(s, c.id, spot.id);
    expect(res.ok, res.message).toBe(true);
    expect(c.branches).toHaveLength(2);
    expect(s.properties[spot.id].use).toEqual({ kind: 'company', companyId: c.id });
    const cand = c.candidates.find((e) => e.role === 'cashier')!;
    expect(hireEmployee(s, c.id, cand.id, res.id).ok).toBe(true);
    expect(s.employees[cand.id].branchId).toBe(res.id);
    advanceDays(s, 20);
    expect(c.branches.every((b) => b.ops.kind === 'retail' && b.ops.lastCustomers > 0)).toBe(true);
    const next = Object.values(s.properties).find((p) => p.type === 'retail' && p.forLease && p.use.kind === 'vacant')!;
    expect(relocateBranch(s, c.id, res.id!, next.id).ok).toBe(true);
    expect(s.properties[spot.id].use.kind).toBe('vacant');
    expect(closeBranch(s, c.id, res.id!).ok).toBe(true);
    expect(c.branches).toHaveLength(1);
    expect(s.employees[cand.id].branchId).toBe('b1'); // moved, not fired
  });

  it('lists independent businesses with real track records and sells them', () => {
    const s = createNewGame({ playerName: 'B', scenarioId: 'investor', seed: 'market' });
    advanceDays(s, 35);
    const listed = listedBusinesses(s);
    expect(listed.length).toBeGreaterThan(0);
    const biz = listed[0];
    expect(biz.history.length).toBeGreaterThanOrEqual(21);
    const nw = netWorth(s);
    const r = buyBusiness(s, biz.id);
    expect(r.ok, r.message).toBe(true);
    expect(biz.owner).toBe('player');
    expect(netWorth(s)).toBeLessThan(nw); // the seller's premium isn't free
  });

  it('buys a rival stake, earns dividends, caps at 49%', () => {
    const s = createNewGame({ playerName: 'B', scenarioId: 'investor', seed: 'stake' });
    expect(buyStake(s, 'vela', 0.25).ok).toBe(true);
    expect(buyStake(s, 'vela', 0.25).ok).toBe(false);
    advanceDays(s, 70);
    expect(s.ledger.entries.some((t) => t.category === 'dividend' && t.from === 'rival:vela')).toBe(true);
    expect(balanceSheet(s).investments).toBeGreaterThan(0);
    expect(sellStake(s, 'vela', 0.25).ok).toBe(true);
    expect(s.rivals.vela.playerStake).toBe(0);
  });

  it('executives cost salary and have effects', () => {
    const { s, c } = richCompany();
    const coo = s.execCandidates.find((e) => e.role === 'coo')!;
    expect(hireExecutive(s, coo.id).ok).toBe(true);
    expect(hasManager(s, c)).toBe(true); // COO can run delegated companies
    expect(updateSettings(s, c.id, { delegated: true }).ok).toBe(true);
    advanceDays(s, 3);
    expect(s.ledger.entries.some((t) => t.memo === 'Executive salaries')).toBe(true);
    expect(fireExecutive(s, coo.id).ok).toBe(true);
    expect(s.executives).toHaveLength(0);
  });

  it('migrates a v1 save to branches', () => {
    const s = createNewGame({ playerName: 'Old', scenarioId: 'owner', seed: 'v1' });
    const raw = JSON.parse(JSON.stringify(s));
    for (const c of Object.values(raw.companies) as any[]) {
      c.locationId = c.branches[0].locationId;
      c.ops = c.branches[0].ops;
      c.equipment = c.branches[0].equipment;
      c.settings.stockTarget = c.branches[0].stockTarget;
      delete c.branches;
      delete c.nextBranch;
      delete c.listing;
    }
    for (const e of Object.values(raw.employees) as any[]) delete e.branchId;
    delete raw.executives;
    delete raw.execCandidates;
    delete raw.settings;
    raw.schemaVersion = 1;
    const m = validateState(raw);
    expect(m.schemaVersion).toBe(SCHEMA_VERSION);
    const cafe = Object.values(m.companies).find((c) => c.owner === 'player')!;
    expect(cafe.branches[0].locationId).toBe('lh-01');
    advanceDays(m, 10);
    expect(cafe.lifetime.revenue).toBeGreaterThan(0);
  });
});

describe('determinism', () => {
  it('same seed and actions produce identical states', () => {
    const run = () => {
      const s = createNewGame({ playerName: 'D', scenarioId: 'owner', seed: 'same-seed' });
      s.createdAt = 0;
      s.id = 'fixed';
      advanceDays(s, 120);
      return JSON.stringify(s);
    };
    expect(run()).toBe(run());
  });
});

describe('core gameplay loop', () => {
  it('entrepreneur leases a storefront, opens a store, hires and earns revenue', () => {
    const s = createNewGame({ playerName: 'E', scenarioId: 'entrepreneur', seed: 'loop' });
    const plan = { subtype: 'convenience' as const, locationId: 'lh-07', locationMode: 'lease' as const };
    const q = quoteFounding(s, plan);
    expect(q.errors).toEqual([]);
    expect(q.minimum).toBeLessThanOrEqual(2500000);
    const res = foundCompany(s, 'Esquina Market', plan, q.minimum + 100000);
    expect(res.ok).toBe(true);
    const c = s.companies[res.id!];
    const cashier = c.candidates.find((e) => e.role === 'cashier')!;
    expect(hireEmployee(s, c.id, cashier.id).ok).toBe(true);
    advanceDays(s, 60);
    expect(c.lifetime.revenue).toBeGreaterThan(0);
    expect(c.statements.length).toBeGreaterThan(0);
    expect(c.history.length).toBe(60);
  });

  it('investor buys a property, rents it, then sells it', () => {
    const s = createNewGame({ playerName: 'I', scenarioId: 'investor', seed: 'prop' });
    const target = Object.values(s.properties).find((p) => p.forSale !== null && p.forSale < 300000000)!;
    const before = s.balances.player;
    expect(buyProperty(s, target.id).ok).toBe(true);
    expect(s.balances.player).toBeLessThan(before);
    expect(rentOut(s, target.id).ok).toBe(true);
    advanceDays(s, 45);
    const rent = s.ledger.entries.filter((t) => t.category === 'rental_income' && t.to === 'player');
    expect(rent.length).toBeGreaterThan(0);
    expect(sellProperty(s, target.id).ok).toBe(true);
    expect(s.properties[target.id].owner).toBe('private');
  });

  it('rejects invalid actions with clear messages', () => {
    const s = createNewGame({ playerName: 'N', scenarioId: 'nobody', seed: 'n' });
    const listed = Object.values(s.properties).find((p) => p.forSale !== null)!;
    const r = buyProperty(s, listed.id);
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/need/);
    const hotel = foundCompany(s, 'X', { subtype: 'hotel', locationId: null, locationMode: 'none' }, 100);
    expect(hotel.ok).toBe(false);
    expect(takeLoan(s, 100000).ok).toBe(false);
  });

  it('nobody can freelance from home and grow', () => {
    const s = createNewGame({ playerName: 'N', scenarioId: 'nobody', seed: 'free' });
    const plan = { subtype: 'agency' as const, locationId: null, locationMode: 'none' as const };
    const q = quoteFounding(s, plan);
    expect(q.minimum).toBeLessThanOrEqual(50000 * 100);
    const r = foundCompany(s, 'Solo Dev', plan, q.minimum);
    expect(r.ok, r.message).toBe(true);
    const c = s.companies[r.id!];
    expect(c.ownerOperated).toBe(true);
    advanceDays(s, 180);
    expect(c.lifetime.revenue).toBeGreaterThan(0);
    expect(netWorth(s)).toBeGreaterThan(500000);
  });

  it('every industry runs for 90 days without NaN', () => {
    const s = createNewGame({ playerName: 'I', scenarioId: 'investor', seed: 'ind' });
    const plans = [
      { subtype: 'saas' as const, locationId: null, locationMode: 'none' as const },
      { subtype: 'agency' as const, locationId: null, locationMode: 'none' as const },
      { subtype: 'foodtruck' as const, locationId: null, locationMode: 'none' as const },
      { subtype: 'online' as const, locationId: null, locationMode: 'none' as const },
      { subtype: 'brokerage' as const, locationId: null, locationMode: 'none' as const },
      { subtype: 'restaurant' as const, locationId: 'brk-04', locationMode: 'lease' as const },
      { subtype: 'boutique' as const, locationId: 'sb-04', locationMode: 'lease' as const },
    ];
    for (const [i, plan] of plans.entries()) {
      const q = quoteFounding(s, plan);
      const r = foundCompany(s, `Co ${i}`, plan, q.recommended);
      expect(r.ok, r.message).toBe(true);
      const c = s.companies[r.id!];
      for (const cand of c.candidates.slice(0, 3)) hireEmployee(s, c.id, cand.id);
      updateSettings(s, c.id, { marketingPerDay: 20000 });
    }
    advanceDays(s, 90);
    for (const c of Object.values(s.companies)) {
      expect(Number.isFinite(c.lifetime.revenue)).toBe(true);
      expect(c.lifetime.revenue).toBeGreaterThan(0);
    }
    expect(Number.isFinite(netWorth(s))).toBe(true);
  });
});

describe('save validation', () => {
  it('accepts a round-tripped state', () => {
    const s = createNewGame({ playerName: 'S', scenarioId: 'double', seed: 's' });
    advanceDays(s, 10);
    const copy = JSON.parse(JSON.stringify(s));
    expect(() => validateState(copy)).not.toThrow();
  });
  it('rejects corrupted and future saves', () => {
    const s = createNewGame({ playerName: 'S', scenarioId: 'owner', seed: 's' });
    const bad = JSON.parse(JSON.stringify(s));
    bad.balances.player = 'lots';
    expect(() => validateState(bad)).toThrow(/Corrupt balance/);
    const future = JSON.parse(JSON.stringify(s));
    future.schemaVersion = 999;
    expect(() => validateState(future)).toThrow(/newer version/);
    expect(() => validateState(null)).toThrow();
  });
});

describe('Alpha 0.3 underground', () => {
  it('runs operations that change turf, money and heat, and keeps money balanced', () => {
    ledgerConfig.window = 1e9;
    try {
      const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: 'ops' });
      const o = playerOrganization(s)!;
      const crew = o.members.filter((m) => m.rank !== 'boss').map((m) => m.id);
      const lh = shareOf(s, o.id, 'littlehavana');
      expect(lh).toBeGreaterThan(0);
      expect(launchOperation(s, { kind: 'collect', crew: [crew[0]], district: 'littlehavana' }).ok).toBe(true);
      expect(launchOperation(s, { kind: 'expand', crew: [crew[1], crew[2]], district: 'littlehavana' }).ok).toBe(true);
      // Busy members can't be reused.
      expect(launchOperation(s, { kind: 'recruit', crew: [crew[0]] }).ok).toBe(false);
      // Moving against a rival is possible wherever they hold turf.
      const q = quoteOperation(s, o, { kind: 'turf', crew: [crew[3], crew[4]], district: 'southbeach', targetOrgId: 'tidebreakers' });
      expect(q.errors).toEqual([]);
      expect(q.chance).toBeGreaterThan(0.05);
      advanceDays(s, 8);
      expect(o.operations).toHaveLength(0);
      expect(s.opReports.length).toBeGreaterThanOrEqual(2);
      expect(Object.values(s.balances).reduce((a, b) => a + b, 0)).toBe(
        s.ledger.entries.reduce((n, t) => n + (t.from === 'world' ? t.amount : 0) - (t.to === 'world' ? t.amount : 0), 0),
      );
    } finally {
      ledgerConfig.window = LEDGER_WINDOW;
    }
  });

  it('diplomacy: gifts, truces and alliances', () => {
    const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: 'dip' });
    expect(proposeAlliance(s, 'tidebreakers').ok).toBe(false); // needs a truce first
    expect(proposeTruce(s, 'tidebreakers').ok).toBe(true);
    for (let i = 0; i < 4; i++) sendGift(s, 'tidebreakers', 3000000);
    expect(proposeAlliance(s, 'tidebreakers').ok).toBe(true);
    expect(playerOrganization(s)!.pacts.tidebreakers).toBe('alliance');
  });

  it('a full case ends in a raid', () => {
    const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: 'raid' });
    const o = playerOrganization(s)!;
    o.heat = 95;
    o.investigation = 99;
    const members = o.members.length;
    advanceDays(s, 8);
    expect(o.investigation).toBeLessThan(50);
    expect(o.members.length).toBeLessThan(members);
    expect(s.news.some((n) => n.headline.startsWith('Raid on'))).toBe(true);
  });

  it('legitimate players can start an organization', () => {
    const s = createNewGame({ playerName: 'L', scenarioId: 'investor', seed: 'org' });
    expect(playerOrganization(s)).toBeNull();
    expect(foundOrganization(s, 'Coral Circle', 'wynwood').ok).toBe(true);
    const o = playerOrganization(s)!;
    expect(shareOf(s, o.id, 'wynwood')).toBeGreaterThan(0);
    advanceDays(s, 60);
    expect(s.ledger.entries.some((t) => t.category === 'org_income')).toBe(true);
  });

  it('decisions resolve with consequences', () => {
    const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: 'sit' });
    const o = playerOrganization(s)!;
    advanceDays(s, 120);
    const seen = s.news.length;
    expect(seen).toBeGreaterThan(0);
    for (const sit of [...o.situations]) expect(resolveSituation(s, sit.id, sit.options[1].id).ok).toBe(true);
    expect(o.situations).toHaveLength(0);
  });
});

describe('Alpha 0.4 kidnapping scenes', () => {
  /** Force the next operation to land on a given outcome by fixing its odds. */
  function runAbduct(seed: string, chanceOverride: number) {
    const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed });
    const o = playerOrganization(s)!;
    const crew = o.members.filter((m) => m.rank !== 'boss').slice(0, 3).map((m) => m.id);
    const q = quoteOperation(s, o, { kind: 'abduct', crew, targetOrgId: 'tidebreakers' });
    expect(q.errors).toEqual([]);
    expect(launchOperation(s, { kind: 'abduct', crew, targetOrgId: 'tidebreakers' }).ok).toBe(true);
    o.operations[0].chance = chanceOverride;
    advanceDays(s, 6);
    return { s, o };
  }

  it('a successful grab creates a hostage scene; ransom pays through the ledger and returns them', () => {
    ledgerConfig.window = 1e9;
    try {
      const { s, o } = runAbduct('kid1', 1);
      const sit = o.situations.find((x) => x.kind === 'hostage_held')!;
      expect(sit).toBeTruthy();
      expect(sit.scene!.length).toBeGreaterThan(2);
      expect(sit.captive).toBeTruthy();
      const t = s.organizations.tidebreakers;
      expect(t.members.some((m) => m.id === sit.captive!.id)).toBe(false);
      expect(o.relations.tidebreakers).toBeLessThanOrEqual(-30);
      const before = s.balances[`org:${o.id}`] ?? 0;
      expect(resolveSituation(s, sit.id, 'ransom').ok).toBe(true);
      expect((s.balances[`org:${o.id}`] ?? 0) - before).toBe(sit.amount);
      expect(t.members.some((m) => m.id === sit.captive!.id)).toBe(true);
      expect(Object.values(s.balances).reduce((a, b) => a + b, 0)).toBe(
        s.ledger.entries.reduce((n, x) => n + (x.from === 'world' ? x.amount : 0) - (x.to === 'world' ? x.amount : 0), 0),
      );
    } finally {
      ledgerConfig.window = LEDGER_WINDOW;
    }
  });

  it('trading a hostage for turf moves district share; you cannot hold two from the same org', () => {
    const { s, o } = runAbduct('kid2', 1);
    const sit = o.situations.find((x) => x.kind === 'hostage_held')!;
    const crew = o.members.filter((m) => m.rank !== 'boss').slice(3, 5).map((m) => m.id);
    expect(quoteOperation(s, o, { kind: 'abduct', crew, targetOrgId: 'tidebreakers' }).errors.join(' ')).toMatch(/already holding/);
    const d = sit.district!;
    const mine = shareOf(s, o.id, d);
    expect(resolveSituation(s, sit.id, 'turf').ok).toBe(true);
    expect(shareOf(s, o.id, d)).toBeGreaterThan(mine);
  });

  it('a rival at war can take one of your members, and paying brings them home', () => {
    const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: 'kid3' });
    const o = playerOrganization(s)!;
    o.relations.tidebreakers = -90;
    s.organizations.tidebreakers.relations[o.id] = -90;
    let sit;
    for (let i = 0; i < 80 && !sit; i++) {
      simulateOrganizationsWeekly(s);
      o.relations.tidebreakers = -90;
      sit = o.situations.find((x) => x.kind === 'member_taken');
    }
    expect(sit).toBeTruthy();
    const count = o.members.length;
    expect(o.members.some((m) => m.id === sit!.captive!.id)).toBe(false);
    s.balances[`org:${o.id}`] = (s.balances[`org:${o.id}`] ?? 0) + sit!.amount!;
    expect(resolveSituation(s, sit!.id, 'pay').ok).toBe(true);
    expect(o.members.length).toBe(count + 1);
  });

  it('an unanswered hostage is released by default when time runs out', () => {
    const { s, o } = runAbduct('kid4', 1);
    const sit = o.situations.find((x) => x.kind === 'hostage_held')!;
    const rel = o.relations.tidebreakers;
    advanceDays(s, 30);
    expect(o.situations.some((x) => x.id === sit.id)).toBe(false);
    expect(s.organizations.tidebreakers.members.some((m) => m.id === sit.captive!.id)).toBe(true);
    expect(o.relations.tidebreakers).toBeGreaterThan(rel);
  });
});

describe('Alpha 0.4 questioning captives', () => {
  it('questioning runs up to 3 rounds with rewards, keeps the captive longer and never loses money', () => {
    ledgerConfig.window = 1e9;
    try {
      let rewards = 0;
      let escapes = 0;
      for (let k = 0; k < 12; k++) {
        const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: `q${k}` });
        const o = playerOrganization(s)!;
        const crew = o.members.filter((m) => m.rank !== 'boss').slice(0, 3).map((m) => m.id);
        launchOperation(s, { kind: 'abduct', crew, targetOrgId: 'tidebreakers' });
        o.operations[0].chance = 1;
        advanceDays(s, 6);
        const sit = o.situations.find((x) => x.kind === 'hostage_held')!;
        expect(sit.options[0].id).toBe('interrogate');
        const firstExpiry = sit.expiresDay;
        const loyalty0 = sit.captive!.loyalty;
        for (let r = 0; r < 3; r++) {
          const res = resolveSituation(s, sit.id, 'interrogate');
          expect(res.ok).toBe(true);
          if (res.id === 'ended') {
            escapes++;
            expect(o.situations.some((x) => x.id === sit.id)).toBe(false);
            break;
          }
          rewards++;
          expect(sit.scene!.length).toBeGreaterThan(3);
          expect(sit.art).toBe('room');
          // Cooldown between rounds.
          expect(resolveSituation(s, sit.id, 'interrogate').ok).toBe(false);
          advanceDays(s, 2);
        }
        if (o.situations.includes(sit)) {
          expect(sit.rounds).toBe(3);
          expect(sit.options.some((x) => x.id === 'interrogate')).toBe(false);
          expect(sit.captive!.loyalty).toBeLessThan(loyalty0);
          expect(sit.expiresDay).toBeGreaterThanOrEqual(firstExpiry);
        }
        expect(Object.values(s.balances).reduce((a, b) => a + b, 0)).toBe(
          s.ledger.entries.reduce((n, x) => n + (x.from === 'world' ? x.amount : 0) - (x.to === 'world' ? x.amount : 0), 0),
        );
      }
      expect(rewards).toBeGreaterThan(10);
      expect(escapes).toBeGreaterThan(0);
    } finally {
      ledgerConfig.window = LEDGER_WINDOW;
    }
  });
});

describe('Alpha 0.4 more capture scenes', () => {
  function bossGame(seed: string) {
    const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed });
    const o = playerOrganization(s)!;
    return { s, o, crew: o.members.filter((m) => m.rank !== 'boss').map((m) => m.id) };
  }
  const conserved = (s: GameState) =>
    expect(Object.values(s.balances).reduce((a, b) => a + b, 0)).toBe(
      s.ledger.entries.reduce((n, x) => n + (x.from === 'world' ? x.amount : 0) - (x.to === 'world' ? x.amount : 0), 0),
    );

  it('grabbing a business rival can force a free stake', () => {
    ledgerConfig.window = 1e9;
    try {
      const { s, o, crew } = bossGame('ceo');
      const r = Object.values(s.rivals).find((x) => x.status === 'active')!;
      expect(launchOperation(s, { kind: 'abduct_ceo', crew: crew.slice(0, 2), targetRivalId: r.id }).ok).toBe(true);
      o.operations[0].chance = 1;
      advanceDays(s, 6);
      const sit = o.situations.find((x) => x.kind === 'ceo_held')!;
      expect(sit.art).toBe('ceo');
      const cash = s.balances.player;
      expect(resolveSituation(s, sit.id, 'stake').ok).toBe(true);
      expect(r.playerStake).toBeGreaterThan(0.15);
      expect(s.balances.player).toBe(cash);
      conserved(s);
    } finally {
      ledgerConfig.window = LEDGER_WINDOW;
    }
  });

  it('grabbing the boss needs influence 60+, and a takeover moves turf and people', () => {
    const { s, o, crew } = bossGame('boss2');
    o.influence = 40;
    expect(quoteOperation(s, o, { kind: 'abduct_boss', crew: crew.slice(0, 3), targetOrgId: 'tidebreakers' }).errors.join(' ')).toMatch(/influence 60/);
    o.influence = 80;
    expect(launchOperation(s, { kind: 'abduct_boss', crew: crew.slice(0, 3), targetOrgId: 'tidebreakers' }).ok).toBe(true);
    o.operations[0].chance = 1;
    advanceDays(s, 9);
    const sit = o.situations.find((x) => x.kind === 'boss_held')!;
    expect(sit).toBeTruthy();
    const members = o.members.length;
    const beach = shareOf(s, o.id, 'southbeach');
    expect(resolveSituation(s, sit.id, 'takeover').ok).toBe(true);
    expect(shareOf(s, o.id, 'southbeach')).toBeGreaterThan(beach);
    expect(o.members.length).toBeGreaterThan(members);
  });

  it('when both sides hold someone, a swap is offered and backup beats a double-cross', () => {
    let crosses = 0;
    for (let k = 0; k < 10; k++) {
      const { s, o, crew } = bossGame(`swap${k}`);
      launchOperation(s, { kind: 'abduct', crew: crew.slice(0, 2), targetOrgId: 'tidebreakers' });
      o.operations[0].chance = 1;
      advanceDays(s, 6);
      // Force them to hold one of ours too.
      o.relations.tidebreakers = -90;
      for (let i = 0; i < 120 && !o.situations.some((x) => x.kind === 'member_taken'); i++) {
        simulateOrganizationsWeekly(s);
        o.relations.tidebreakers = -90;
        const held = o.situations.find((x) => x.kind === 'hostage_held');
        if (held) held.expiresDay = s.day + 30;
      }
      advanceDays(s, 1);
      const swap = o.situations.find((x) => x.kind === 'swap_offer');
      // The captive can escape before the offer arrives; then there is nothing to trade.
      if (!o.situations.some((x) => x.kind === 'hostage_held') || !o.situations.some((x) => x.kind === 'member_taken')) {
        if (swap) expect(resolveSituation(s, swap.id, 'swap').message).toMatch(/off/);
        continue;
      }
      expect(swap).toBeTruthy();
      const taken = o.situations.find((x) => x.kind === 'member_taken')!;
      s.balances[`org:${o.id}`] = (s.balances[`org:${o.id}`] ?? 0) + 1000000;
      const before = o.members.length;
      const r = resolveSituation(s, swap!.id, 'swap_ready');
      expect(r.ok).toBe(true);
      // With backup you always get your person back.
      expect(o.members.length).toBe(before + 1);
      expect(o.situations.some((x) => x.id === taken.id)).toBe(false);
      if (/double-cross/.test(r.message)) {
        crosses++;
        expect(o.situations.some((x) => x.kind === 'hostage_held')).toBe(true);
      }
    }
    expect(crosses).toBeGreaterThan(0);
  });

  it('a rival can take your executive; paying comes from personal cash', () => {
    ledgerConfig.window = 1e9;
    try {
      const { s, o } = bossGame('exec');
      const cand = s.execCandidates[0];
      expect(hireExecutive(s, cand.id).ok).toBe(true);
      o.relations.tidebreakers = -90;
      let sit;
      for (let i = 0; i < 200 && !sit; i++) {
        simulateOrganizationsWeekly(s);
        o.relations.tidebreakers = -90;
        if (!s.executives.length && !o.situations.some((x) => x.kind === 'exec_taken')) break;
        sit = o.situations.find((x) => x.kind === 'exec_taken');
      }
      expect(sit).toBeTruthy();
      expect(s.executives.length).toBe(0);
      const cash = s.balances.player;
      expect(resolveSituation(s, sit!.id, 'pay').ok).toBe(true);
      expect(s.balances.player).toBe(cash - sit!.amount!);
      expect(s.executives.length).toBe(1);
      conserved(s);
    } finally {
      ledgerConfig.window = LEDGER_WINDOW;
    }
  });
});

describe('Alpha 0.4 scene variety and captivity events', () => {
  it('never plays the same kidnapping scene twice in a row, and rivals wait 45 days between grabs', () => {
    const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: 'variety' });
    const o = playerOrganization(s)!;
    o.relations.tidebreakers = -90;
    const scenes: string[] = [];
    const days: number[] = [];
    for (let i = 0; i < 400 && scenes.length < 6; i++) {
      simulateOrganizationsWeekly(s);
      s.day += 7;
      o.relations.tidebreakers = -90;
      const t = o.situations.find((x) => x.kind === 'member_taken');
      if (t) {
        scenes.push(t.scene![0]);
        days.push(s.day);
        resolveSituation(s, t.id, 'refuse');
        if (o.members.filter((m) => m.rank !== 'boss').length < 4) o.members.push({ id: `x${i}`, name: 'Filler Person', rank: 'associate', loyalty: 90, skill: 40, weeklyCut: 0 });
      }
    }
    expect(scenes.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < scenes.length; i++) {
      expect(scenes[i]).not.toBe(scenes[i - 1]);
      expect(days[i] - days[i - 1]).toBeGreaterThanOrEqual(45);
    }
  });

  it('hideouts cap how many people you can hold and can be upgraded with treasury money', () => {
    const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: 'hide' });
    const o = playerOrganization(s)!;
    const crew = o.members.filter((m) => m.rank !== 'boss').map((m) => m.id);
    launchOperation(s, { kind: 'abduct', crew: crew.slice(0, 2), targetOrgId: 'tidebreakers' });
    o.operations[0].chance = 1;
    advanceDays(s, 6);
    expect(quoteOperation(s, o, { kind: 'abduct', crew: crew.slice(2, 4), targetOrgId: 'northside' }).errors.join(' ')).toMatch(/hideout is full/);
    expect(upgradeHideout(s).ok).toBe(true);
    expect(quoteOperation(s, o, { kind: 'abduct', crew: crew.slice(2, 4), targetOrgId: 'northside' }).errors.join(' ')).not.toMatch(/hideout is full/);
  });

  it('holding a captive for weeks produces events, and every event resolves cleanly', () => {
    ledgerConfig.window = 1e9;
    try {
      const kinds = new Set<string>();
      for (let k = 0; k < 25; k++) {
        const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: `ev${k}` });
        const o = playerOrganization(s)!;
        const crew = o.members.filter((m) => m.rank !== 'boss').map((m) => m.id);
        launchOperation(s, { kind: 'abduct', crew: crew.slice(0, 2), targetOrgId: 'northside' });
        o.operations[0].chance = 1;
        o.heat = 80;
        for (let d = 0; d < 60; d++) {
          advanceDays(s, 1);
          const h = o.situations.find((x) => x.kind === 'hostage_held');
          if (h) h.expiresDay = s.day + 30;
          for (const ev of o.situations.filter((x) => ['escape_attempt', 'police_close', 'family_visit', 'captive_deal'].includes(x.kind))) {
            kinds.add(ev.kind);
            expect(resolveSituation(s, ev.id, ev.options[0].id).ok).toBe(true);
          }
        }
        expect(Object.values(s.balances).reduce((a, b) => a + b, 0)).toBe(
          s.ledger.entries.reduce((n, x) => n + (x.from === 'world' ? x.amount : 0) - (x.to === 'world' ? x.amount : 0), 0),
        );
      }
      expect(kinds.size).toBeGreaterThanOrEqual(3);
    } finally {
      ledgerConfig.window = LEDGER_WINDOW;
    }
  });

  it('a takeover makes the other crews unite, and an exiled boss comes back for revenge', () => {
    const s = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: 'war' });
    const o = playerOrganization(s)!;
    o.influence = 90;
    const crew = o.members.filter((m) => m.rank !== 'boss').map((m) => m.id);
    launchOperation(s, { kind: 'abduct_boss', crew: crew.slice(0, 3), targetOrgId: 'tidebreakers' });
    o.operations[0].chance = 1;
    advanceDays(s, 9);
    resolveSituation(s, o.situations.find((x) => x.kind === 'boss_held')!.id, 'takeover');
    expect(o.situations.some((x) => x.kind === 'coalition')).toBe(true);
    expect(o.relations.northside).toBeLessThanOrEqual(-50);

    const s2 = createNewGame({ playerName: 'U', scenarioId: 'boss', seed: 'exile' });
    const o2 = playerOrganization(s2)!;
    o2.influence = 90;
    const crew2 = o2.members.filter((m) => m.rank !== 'boss').map((m) => m.id);
    launchOperation(s2, { kind: 'abduct_boss', crew: crew2.slice(0, 3), targetOrgId: 'northside' });
    o2.operations[0].chance = 1;
    advanceDays(s2, 9);
    resolveSituation(s2, o2.situations.find((x) => x.kind === 'boss_held')!.id, 'exile');
    expect(o2.exiled?.length).toBe(1);
    o2.exiled![0].returnDay = s2.day;
    simulateOrganizationsWeekly(s2);
    const rev = o2.situations.find((x) => x.kind === 'revenge');
    expect(rev).toBeTruthy();
    expect(resolveSituation(s2, rev!.id, 'hide').ok).toBe(true);
  });
});
