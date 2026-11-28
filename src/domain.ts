const rangeError = 'A szám kívül esik a megjeleníthető tartományon.';
const invalidExpression = 'Ellenőrizd a műveleteket és a zárójeleket.';
const digits = String.raw`(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)`;
const numericLiteral = String.raw`(?:${digits}(?:[,.]\d*)?|[,.]\d+)(?:[eE][+-]?\d+)?`;
const completeNumber = new RegExp(`^[+-]?${numericLiteral}$`);
const numberAtStart = new RegExp(`^${numericLiteral}`);

function finite(value: number): number {
  if (!Number.isFinite(value)) throw new Error(rangeError);
  return value === 0 ? 0 : value;
}

export function parseNumber(input: string): number {
  const normalized = input.trim().replace(/−/g, '-');
  if (!completeNumber.test(normalized)) {
    throw new Error('Adj meg egy számot, például 1,25.');
  }

  return finite(Number(normalized.replace(/[ \u00a0\u202f]/g, '').replace(',', '.')));
}

const decimalFormatter = new Intl.NumberFormat('hu-HU', {
  maximumSignificantDigits: 12,
});
const scientificFormatter = new Intl.NumberFormat('hu-HU', {
  notation: 'scientific',
  maximumSignificantDigits: 12,
});

export function formatNumber(value: number): string {
  const safeValue = finite(value);
  const magnitude = Math.abs(safeValue);
  const formatter = magnitude >= 1e15 || (magnitude > 0 && magnitude < 1e-9)
    ? scientificFormatter
    : decimalFormatter;
  return formatter.format(safeValue);
}

const conversionGroups: Record<string, Record<string, number>> = {
  Hossz: { mm: 0.001, cm: 0.01, dm: 0.1, m: 1, km: 1000 },
  Terület: { 'mm²': 0.000001, 'cm²': 0.0001, 'dm²': 0.01, 'm²': 1, ha: 10000, 'km²': 1000000 },
  Térfogat: { mL: 0.000001, L: 0.001, 'mm³': 1e-9, 'cm³': 1e-6, 'dm³': 1e-3, 'm³': 1, 'km³': 1e9 },
  Tömeg: { g: 0.001, kg: 1, t: 1000 },
};

export const units: Record<string, readonly string[]> = Object.fromEntries(
  Object.entries(conversionGroups).map(([category, factors]) => [category, Object.keys(factors)]),
);

export function convert(value: number, from: string, to: string): number {
  const group = Object.values(conversionGroups).find(
    (factors) => Object.hasOwn(factors, from) && Object.hasOwn(factors, to),
  );
  if (!group) throw new Error('Azonos típusú mértékegységeket válassz.');
  return finite(value * (group[from] / group[to]));
}

export function convertAreaVolume(
  value: number, from: string, to: string, thickness: number, thicknessUnit: string,
): number {
  if (finite(value) < 0) throw new Error('A terület és a térfogat nem lehet negatív.');
  if (!Object.hasOwn(conversionGroups.Hossz, thicknessUnit)) {
    throw new Error('A rétegvastagsághoz hosszúsági mértékegységet válassz.');
  }
  const depthMetres = convert(thickness, thicknessUnit, 'm');
  if (depthMetres <= 0) throw new Error('A rétegvastagság legyen pozitív.');

  if (Object.hasOwn(conversionGroups.Terület, from) && Object.hasOwn(conversionGroups.Térfogat, to)) {
    return convert(convert(value, from, 'm²') * depthMetres, 'm³', to);
  }
  if (Object.hasOwn(conversionGroups.Térfogat, from) && Object.hasOwn(conversionGroups.Terület, to)) {
    return convert(convert(value, from, 'm³') / depthMetres, 'm²', to);
  }
  throw new Error('Egy terület- és egy térfogat-mértékegységet válassz.');
}

export function scale(value: number, ratio: number, toReal: boolean): number {
  if (value < 0) throw new Error('A távolság nem lehet negatív.');
  if (finite(ratio) <= 0) throw new Error('A méretarány nevezője legyen pozitív.');
  return finite(toReal ? value * ratio : value / ratio);
}

export function scaleWithUnits(
  value: number, plan: number, planUnit: string, real: number, realUnit: string, toReal: boolean,
): number {
  if (!Object.hasOwn(conversionGroups.Hossz, planUnit) || !Object.hasOwn(conversionGroups.Hossz, realUnit)) {
    throw new Error('A méretarány mindkét oldalához hosszúsági mértékegységet válassz.');
  }
  if (finite(plan) <= 0 || finite(real) <= 0) {
    throw new Error('A méretarány mindkét oldala legyen pozitív.');
  }
  // The measured value is already in the selected source unit.
  return scale(value, real / plan, toReal);
}

export function slope(riseMetres: number, runMetres: number): { percent: number; degrees: number } {
  if (finite(runMetres) <= 0) throw new Error('A vízszintes távolság legyen pozitív.');
  const rise = finite(riseMetres);
  return {
    percent: finite(100 * (rise / runMetres)),
    degrees: finite(Math.atan2(rise, runMetres) * 180 / Math.PI),
  };
}

export function layer(areaSquareMetres: number, thicknessCentimetres: number): number {
  if (areaSquareMetres < 0 || thicknessCentimetres < 0) {
    throw new Error('A terület és a rétegvastagság nem lehet negatív.');
  }
  return finite(areaSquareMetres * (thicknessCentimetres / 100));
}

function trig(method: string, degrees: number): number {
  const angle = degrees % 360;
  const radians = angle * (Math.PI / 180);
  if (method === 'sin') return angle % 180 === 0 ? 0 : Math.sin(radians);
  const vertical = Math.abs(angle % 180) === 90;
  if (method === 'cos') return vertical ? 0 : Math.cos(radians);
  if (vertical) throw new Error('A tangens ennél a szögnél nincs értelmezve.');
  return angle % 180 === 0 ? 0 : Math.tan(radians);
}

export function calculate(expression: string): number {
  if (expression.length > 512) throw new Error('A művelet túl hosszú.');

  const input = expression.replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  let position = 0;

  function current(): string {
    while (/\s/.test(input[position] ?? '')) position++;
    return input[position] ?? '';
  }

  function readValue(): number {
    const token = current();
    if (token === '+' || token === '-') {
      position++;
      const operand = readValue();
      return token === '-' ? -operand : operand;
    }

    const fn = /^(sin|cos|tan)\s*\(/.exec(input.slice(position));
    if (token === '(' || fn) {
      position += fn?.[0].length ?? 1;
      const result = readSum();
      if (current() !== ')') throw new Error(invalidExpression);
      position++;
      return fn ? trig(fn[1], result) : result;
    }

    const match = numberAtStart.exec(input.slice(position));
    if (!match) throw new Error(invalidExpression);
    position += match[0].length;
    return parseNumber(match[0]);
  }

  function readProduct(): number {
    let result = readValue();
    let operator = current();
    while (operator === '*' || operator === '/') {
      position++;
      const operand = readValue();
      if (operator === '/' && operand === 0) throw new Error('Nullával nem lehet osztani.');
      result = finite(operator === '*' ? result * operand : result / operand);
      operator = current();
    }
    return result;
  }

  function readSum(): number {
    let result = readProduct();
    let operator = current();
    while (operator === '+' || operator === '-') {
      position++;
      const operand = readProduct();
      result = finite(operator === '+' ? result + operand : result - operand);
      operator = current();
    }
    return result;
  }

  const result = readSum();
  if (current()) throw new Error(invalidExpression);
  return finite(result);
}
