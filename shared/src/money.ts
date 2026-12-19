/**
 * Money is ALWAYS integer paise (1 rupee = 100 paise). No floats anywhere.
 * Values fit comfortably in a JS number (safe up to ~9×10^13 rupees).
 */
export type Paise = number;

export function assertPaise(value: number, label = 'amount'): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be an integer number of paise, got ${value}`);
  }
}

export const rupeesToPaise = (rupees: number): Paise => Math.round(rupees * 100);

/** Integer division rounding half up (for non-negative numerators). */
function divRoundHalfUp(numerator: number, denominator: number): number {
  return Math.floor((numerator * 2 + denominator) / (denominator * 2));
}

/** "₹1,23,456.00" with Indian digit grouping. */
export function formatINR(paise: Paise, opts: { showPaise?: boolean } = {}): string {
  assertPaise(paise);
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const rest = abs % 100;
  const s = String(rupees);
  let grouped: string;
  if (s.length <= 3) {
    grouped = s;
  } else {
    const last3 = s.slice(-3);
    const head = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    grouped = `${head},${last3}`;
  }
  const showPaise = opts.showPaise ?? rest !== 0;
  return `${sign}₹${grouped}${showPaise ? '.' + String(rest).padStart(2, '0') : ''}`;
}

// ── GST ─────────────────────────────────────────────────────────────────────

export interface GstBreakdown {
  taxableValue: Paise;
  cgst: Paise;
  sgst: Paise;
  igst: Paise;
  /** taxableValue + cgst + sgst + igst */
  total: Paise;
}

/** Split a GST-inclusive amount. rateBps: 1800 = 18%. */
export function splitInclusive(
  grossPaise: Paise,
  rateBps: number,
  intraState: boolean,
): GstBreakdown {
  assertPaise(grossPaise, 'gross');
  const taxable = divRoundHalfUp(grossPaise * 10000, 10000 + rateBps);
  return withTax(taxable, grossPaise - taxable, intraState);
}

/** Add GST on top of an exclusive amount. */
export function addExclusive(netPaise: Paise, rateBps: number, intraState: boolean): GstBreakdown {
  assertPaise(netPaise, 'net');
  const tax = divRoundHalfUp(netPaise * rateBps, 10000);
  return withTax(netPaise, tax, intraState);
}

function withTax(taxable: Paise, tax: Paise, intraState: boolean): GstBreakdown {
  if (intraState) {
    const cgst = Math.floor(tax / 2);
    const sgst = tax - cgst;
    return { taxableValue: taxable, cgst, sgst, igst: 0, total: taxable + tax };
  }
  return { taxableValue: taxable, cgst: 0, sgst: 0, igst: tax, total: taxable + tax };
}

export type TaxTreatment = 'taxable' | 'exempt' | 'pure_agent';

export interface LineInput {
  unitPricePaise: Paise;
  quantity: number; // can be fractional hours, but usually an integer
  discountPaise?: Paise;
  taxTreatment: TaxTreatment;
  gstRateBps: number;
}

export interface LineResult extends GstBreakdown {
  /** For exempt / pure_agent lines the whole line is non-taxable. */
  nonTaxable: Paise;
  lineTotal: Paise;
}

export interface PricingContext {
  pricesIncludeGst: boolean;
  intraState: boolean;
}

/** Price one invoice line. quantity × unit − discount, then tax per treatment. */
export function priceLine(line: LineInput, ctx: PricingContext): LineResult {
  assertPaise(line.unitPricePaise, 'unitPrice');
  const discount = line.discountPaise ?? 0;
  assertPaise(discount, 'discount');
  const base = Math.round(line.unitPricePaise * line.quantity) - discount;
  if (base < 0) throw new RangeError('discount is larger than the line amount');

  if (line.taxTreatment !== 'taxable') {
    return {
      taxableValue: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      total: 0,
      nonTaxable: base,
      lineTotal: base,
    };
  }
  const g = ctx.pricesIncludeGst
    ? splitInclusive(base, line.gstRateBps, ctx.intraState)
    : addExclusive(base, line.gstRateBps, ctx.intraState);
  return { ...g, nonTaxable: 0, lineTotal: g.total };
}

export interface InvoiceTotals {
  taxableValue: Paise;
  cgst: Paise;
  sgst: Paise;
  igst: Paise;
  nonTaxable: Paise;
  roundOff: Paise;
  total: Paise;
}

/** Sum lines and round the invoice total to the nearest rupee (round-off is within ±50 paise). */
export function summariseInvoice(lines: LineResult[]): InvoiceTotals {
  const sum = lines.reduce(
    (acc, l) => ({
      taxableValue: acc.taxableValue + l.taxableValue,
      cgst: acc.cgst + l.cgst,
      sgst: acc.sgst + l.sgst,
      igst: acc.igst + l.igst,
      nonTaxable: acc.nonTaxable + l.nonTaxable,
    }),
    { taxableValue: 0, cgst: 0, sgst: 0, igst: 0, nonTaxable: 0 },
  );
  const exact = sum.taxableValue + sum.cgst + sum.sgst + sum.igst + sum.nonTaxable;
  const rounded = Math.round(exact / 100) * 100;
  const roundOff = rounded - exact;
  return { ...sum, roundOff, total: exact + roundOff };
}

/** Split `total` into installments by percentage (basis points); last one absorbs rounding. */
export function splitInstallments(total: Paise, percentagesBps: number[]): Paise[] {
  assertPaise(total, 'total');
  if (percentagesBps.reduce((a, b) => a + b, 0) !== 10000) {
    throw new RangeError('installment percentages must add up to 100%');
  }
  const parts = percentagesBps.map((bps) => Math.floor((total * bps) / 10000));
  const allocated = parts.reduce((a, b) => a + b, 0);
  parts[parts.length - 1] = (parts[parts.length - 1] ?? 0) + (total - allocated);
  return parts;
}
