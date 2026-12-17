import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PARAMS = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../model/scenarios.json'), 'utf8'));
export const ENGINE_VERSION = '1.0.0-ssot';

function finite(name, v, { min = 0, exclusive = false, max = Infinity } = {}) {
  if (typeof v !== 'number' || !Number.isFinite(v) || (exclusive ? v <= min : v < min) || v > max) {
    throw Object.assign(new TypeError(`${name} không hợp lệ`), { code: 'INVALID_INPUT', field: name });
  }
  return v;
}
function validateVehicle(v, key) {
  for (const k of ['price','consumption','consumptionFactor','energyPrice','maintenanceAnnual','tirePrice','tireLifetimeKm','registrationRate','residualRate','insuranceDepreciation']) {
    if (v[k] === undefined || v[k] === null) throw new TypeError(`${key}.${k} bị thiếu`);
    finite(`${key}.${k}`, v[k], { min: 0, exclusive: ['price','consumption','consumptionFactor','tireLifetimeKm'].includes(k) });
  }
  if (v.registrationRate > 2 || v.residualRate > 1 || v.insuranceDepreciation > 1) throw new RangeError(`${key}: tỷ lệ ngoài phạm vi`);
  if (key === 'bev') {
    finite('bev.publicPrice', v.publicPrice, { min: 0, exclusive: true });
    finite('bev.publicShare', v.publicShare, { min: 0, max: 1 });
    finite('bev.chargingEfficiency', v.chargingEfficiency, { min: 0, exclusive: true, max: 1 });
  }
}
export function validateInputs(ice, bev, usage) {
  validateVehicle(ice, 'ice'); validateVehicle(bev, 'bev');
  finite('kmPerYear', usage.kmPerYear, { min: 0, exclusive: true });
  finite('years', usage.years, { min: 0, exclusive: true, max: 10 });
  if (!Number.isInteger(usage.years)) throw new TypeError('years phải là số nguyên');
  finite('discountRate', usage.discountRate, { min: 0, max: 1 });
  for (const k of ['plateFee','parkingMonthly','roadFeeAnnual','inspectionFee','insuranceRate','inspectionCycleYears','gasolineFactorKgPerLiter','electricityGridFactorKgPerKwh']) {
    if (usage[k] === undefined || usage[k] === null) throw new TypeError(`usage.${k} bị thiếu`);
    finite(`usage.${k}`, usage[k], { min: 0, exclusive: k === 'inspectionCycleYears' });
  }
  finite('energyGrowth', usage.energyGrowth, { min: -0.99, max: 2 });
  finite('maintenanceGrowth', usage.maintenanceGrowth, { min: -0.99, max: 2 });
}
export function realWorldConsumption(consumption, factor) {
  finite('consumption', consumption, { min: 0, exclusive: true });
  finite('factor', factor, { min: 0, exclusive: true });
  return consumption * factor;
}
export function energyCostPerKm(vehicle, type) {
  if (type === 'ice') return realWorldConsumption(vehicle.consumption, vehicle.consumptionFactor) * vehicle.energyPrice / 100;
  const e = realWorldConsumption(vehicle.consumption, vehicle.consumptionFactor);
  const blended = vehicle.energyPrice * (1 - vehicle.publicShare) + vehicle.publicPrice * vehicle.publicShare;
  return e * blended / (100 * vehicle.chargingEfficiency);
}
export function upfrontCost(vehicle, usage) {
  return vehicle.price * (1 + vehicle.registrationRate) + usage.plateFee + (vehicle.chargerInstallation || 0);
}
export function computeVehicleTco(vehicle, type, usage, { years = usage.years, resaleRate = vehicle.residualRate, includeAgeCurve = false, resaleCurve = null } = {}) {
  finite('years', years, { min: 0, exclusive: true, max: 10 });
  if (!Number.isInteger(years)) throw new TypeError('years phải là số nguyên');
  finite('resaleRate', resaleRate, { min: 0, max: 1 });
  const upfront = upfrontCost(vehicle, usage);
  const consumption = realWorldConsumption(vehicle.consumption, vehicle.consumptionFactor);
  const blendedPrice = type === 'bev' ? vehicle.energyPrice * (1 - vehicle.publicShare) + vehicle.publicPrice * vehicle.publicShare : vehicle.energyPrice;
  const yearly = [];
  let sumNominal = 0, sumDiscounted = 0;
  for (let y = 1; y <= years; y++) {
    const energy = type === 'ice'
      ? usage.kmPerYear * consumption / 100 * blendedPrice * (1 + usage.energyGrowth) ** (y - 1)
      : usage.kmPerYear * consumption / (100 * vehicle.chargingEfficiency) * blendedPrice * (1 + usage.energyGrowth) ** (y - 1);
    const maintenance = vehicle.maintenanceAnnual * (1 + usage.maintenanceGrowth) ** (y - 1);
    const tires = usage.kmPerYear * vehicle.tirePrice / vehicle.tireLifetimeKm;
    const insurance = vehicle.price * usage.insuranceRate * (1 - vehicle.insuranceDepreciation) ** (y - 1);
    const fixed = usage.roadFeeAnnual + usage.inspectionFee / usage.inspectionCycleYears + usage.parkingMonthly * 12;
    const battery = type === 'bev' && vehicle.batteryReplacementYear === y ? vehicle.batteryReplacementCost : 0;
    const total = energy + maintenance + tires + insurance + fixed + battery;
    const row = { year: y, energy, maintenance, tires, insurance, fixed, battery, total };
    yearly.push(row); sumNominal += total; sumDiscounted += total / (1 + usage.discountRate) ** y;
  }
  const chosenResaleRate = includeAgeCurve && resaleCurve ? resaleCurve[years - 1] : resaleRate;
  const resale = vehicle.price * chosenResaleRate;
  const tcoNominal = upfront + sumNominal - resale;
  const tcoNpv = upfront + sumDiscounted - resale / (1 + usage.discountRate) ** years;
  const totalKm = usage.kmPerYear * years;
  const energyPerKm = energyCostPerKm(vehicle, type);
  return {
    id: vehicle.id, name: vehicle.name, upfront: { total: upfront }, tcoNominal, tcoNpv,
    tcoPerKm: totalKm > 0 ? tcoNominal / totalKm : null,
    energyPerKm, resale, resaleRate: chosenResaleRate, variablePerKm: energyPerKm + vehicle.tirePrice / vehicle.tireLifetimeKm,
    yearly, totalKm
  };
}
export function breakEven(ice, bev, usage) {
  const deltaI = bev.upfront.total - ice.upfront.total;
  const deltaC = ice.variablePerKm - bev.variablePerKm;
  const series = [{ year: 0, iceCumulative: ice.upfront.total, bevCumulative: bev.upfront.total, balance: deltaI }];
  const annualSavingYear1 = ice.yearly.length && bev.yearly.length ? ice.yearly[0].total - bev.yearly[0].total : null;
  const simpleYear = deltaI <= 0 ? 0 : (annualSavingYear1 > 0 ? deltaI / annualSavingYear1 : null);
  const simpleKm = simpleYear === null ? null : simpleYear * usage.kmPerYear;
  const variableOnlyKm = deltaI <= 0 ? 0 : (deltaC > 0 ? deltaI / deltaC : null);
  let balance = deltaI, exactYear = deltaI <= 0 ? 0 : null, year = deltaI <= 0 ? 0 : null;
  for (let i = 0; i < Math.min(ice.yearly.length, bev.yearly.length); i++) {
    const prev = balance;
    balance += bev.yearly[i].total - ice.yearly[i].total;
    series.push({ year: i + 1, iceCumulative: ice.upfront.total + ice.yearly.slice(0, i + 1).reduce((a, r) => a + r.total, 0), bevCumulative: bev.upfront.total + bev.yearly.slice(0, i + 1).reduce((a, r) => a + r.total, 0), balance });
    if (exactYear === null && prev > 0 && balance <= 0) {
      exactYear = i + prev / (prev - balance); year = i + 1;
    }
  }
  return { breakEvenYear: year, exactYear, breakEvenKm: exactYear === null ? null : exactYear * usage.kmPerYear, simpleYear, simpleKm, variableOnlyKm, annualSavingYear1, status: exactYear === 0 ? 'IMMEDIATE' : (exactYear === null ? (deltaC <= 0 ? 'NO_PAYBACK_UNDER_ASSUMPTIONS' : 'NOT_WITHIN_PERIOD') : 'REACHED'), deltaInitial: deltaI, deltaVariablePerKm: deltaC, series };
}
export function compare(iceInput = DEFAULT_PARAMS.vehicles.ice, bevInput = DEFAULT_PARAMS.vehicles.bev, usageInput = DEFAULT_PARAMS.usage, options = {}) {
  const usage = { ...DEFAULT_PARAMS.usage, ...usageInput };
  const ice = { ...DEFAULT_PARAMS.vehicles.ice, ...iceInput };
  const bev = { ...DEFAULT_PARAMS.vehicles.bev, ...bevInput };
  validateInputs(ice, bev, usage);
  const a = computeVehicleTco(ice, 'ice', usage, { years: options.years ?? usage.years, resaleRate: options.iceResaleRate ?? ice.residualRate, includeAgeCurve: options.includeAgeCurve, resaleCurve: options.iceResaleCurve });
  const b = computeVehicleTco(bev, 'bev', usage, { years: options.years ?? usage.years, resaleRate: options.bevResaleRate ?? bev.residualRate, includeAgeCurve: options.includeAgeCurve, resaleCurve: options.bevResaleCurve });
  const delta = b.tcoNominal - a.tcoNominal;
  return { ice: a, bev: b, diff: { tcoNominal: delta, tcoNpv: b.tcoNpv - a.tcoNpv, winner: delta < 0 ? 'BEV' : delta > 0 ? 'ICE' : 'EQUAL', saving: -delta, savingPercent: a.tcoNominal > 0 ? -delta / a.tcoNominal * 100 : null }, breakEven: breakEven(a, b, usage) };
}
export function emissions(vehicle, type, usage) {
  const d = usage.kmPerYear;
  const real = realWorldConsumption(vehicle.consumption, vehicle.consumptionFactor);
  if (type === 'ice') {
    const liters = d * real / 100;
    const kg = liters * usage.gasolineFactorKgPerLiter;
    return { scope: 'TTW', annualEnergy: liters, annualCo2Kg: kg, co2GramsPerKm: d > 0 ? kg * 1000 / d : null, factorLabel: 'Giả định mô phỏng' };
  }
  const gridKwh = d * real / (100 * vehicle.chargingEfficiency);
  const gridKg = gridKwh * usage.electricityGridFactorKgPerKwh;
  return { scope: 'TTW', annualEnergy: 0, annualCo2Kg: 0, co2GramsPerKm: d > 0 ? 0 : null, gridKwh, gridCo2Kg: gridKg, gridCo2GramsPerKm: d > 0 ? gridKg * 1000 / d : null, factorLabel: 'Giả định mô phỏng – không phải hệ số chính thức của Việt Nam' };
}
export function runAll(params = DEFAULT_PARAMS) {
  const usage = { ...params.usage };
  const base = compare(params.vehicles.ice, params.vehicles.bev, usage);
  const annual10 = compare(params.vehicles.ice, params.vehicles.bev, { ...usage, years: 10 }, { years: 10 });
  const extended10 = compare(params.vehicles.ice, params.vehicles.bev, { ...usage, years: 10 }, {
    years: 10, includeAgeCurve: true, iceResaleCurve: params.resaleCurves.ice, bevResaleCurve: params.resaleCurves.bev
  });
  const noEvTax = compare(params.vehicles.ice, { ...params.vehicles.bev, registrationRate: 0.12 }, usage);
  const sr = params.sensitivityRanges;
  const sensitivityDefs = [
    { key: 'fuelPrice', label: 'Giá xăng', low: params.vehicles.ice.energyPrice * sr.fuelPriceMultipliers[0], high: params.vehicles.ice.energyPrice * sr.fuelPriceMultipliers[1] },
    { key: 'electricityPrice', label: 'Giá điện', low: params.vehicles.bev.energyPrice * sr.electricityPriceMultipliers[0], high: params.vehicles.bev.energyPrice * sr.electricityPriceMultipliers[1] },
    { key: 'kmPerYear', label: 'Quãng đường/năm', low: sr.annualDistanceKm[0], high: sr.annualDistanceKm[1] },
    { key: 'maintenanceICE', label: 'Bảo dưỡng xe xăng', low: params.vehicles.ice.maintenanceAnnual * sr.iceMaintenanceMultipliers[0], high: params.vehicles.ice.maintenanceAnnual * sr.iceMaintenanceMultipliers[1] },
    { key: 'residualICE', label: 'Tỷ lệ bán lại xe xăng', low: sr.iceResaleRate[0], high: sr.iceResaleRate[1] },
    { key: 'residualBEV', label: 'Tỷ lệ bán lại xe điện', low: sr.bevResaleRate[0], high: sr.bevResaleRate[1] },
    { key: 'discountRate', label: 'Lãi suất chiết khấu', low: sr.discountRate[0], high: sr.discountRate[1] }
  ];
  const sensitivity = sensitivityDefs.map(def => {
    const calc = value => {
      const i = { ...params.vehicles.ice }, b = { ...params.vehicles.bev }, u = { ...usage };
      if (def.key === 'fuelPrice') i.energyPrice = value;
      if (def.key === 'electricityPrice') { const factor = value / params.vehicles.bev.energyPrice; b.energyPrice = value; b.publicPrice = params.vehicles.bev.publicPrice * factor; }
      if (def.key === 'kmPerYear') u.kmPerYear = value;
      if (def.key === 'maintenanceICE') i.maintenanceAnnual = value;
      if (def.key === 'residualICE') i.residualRate = value;
      if (def.key === 'residualBEV') b.residualRate = value;
      if (def.key === 'discountRate') u.discountRate = value;
      const r = compare(i, b, u);
      return def.key === 'discountRate' ? r.diff.tcoNpv : r.diff.tcoNominal;
    };
    const lowDelta = calc(def.low), highDelta = calc(def.high);
    return { ...def, lowDelta, highDelta, swing: Math.abs(highDelta - lowDelta) };
  }).sort((x,y) => y.swing - x.swing);
  const matrix = [];
  for (const fuelFactor of sr.matrixFuelMultipliers) for (const elecFactor of sr.matrixElectricityMultipliers) for (const km of sr.matrixAnnualDistanceKm) {
    const i = { ...params.vehicles.ice, energyPrice: params.vehicles.ice.energyPrice * fuelFactor };
    const b = { ...params.vehicles.bev, energyPrice: params.vehicles.bev.energyPrice * elecFactor, publicPrice: params.vehicles.bev.publicPrice * elecFactor };
    const r = compare(i,b,{...usage,kmPerYear:km});
    matrix.push({ fuelFactor, electricityFactor: elecFactor, kmPerYear: km, tcoIce: r.ice.tcoNominal, tcoBev: r.bev.tcoNominal, delta: r.diff.tcoNominal, winner: r.diff.winner });
  }
  const cf=params.combinedScenarios.favorableForBev, ca=params.combinedScenarios.adverseForBev;
  const combined = [
    (() => { const i={...params.vehicles.ice,energyPrice:params.vehicles.ice.energyPrice*cf.fuelPriceMultiplier}; const b={...params.vehicles.bev,energyPrice:params.vehicles.bev.energyPrice*cf.electricityPriceMultiplier,publicPrice:params.vehicles.bev.publicPrice*cf.electricityPriceMultiplier,residualRate:cf.bevResaleRate,registrationRate:cf.bevRegistrationRate}; const r=compare(i,b,{...usage,kmPerYear:cf.kmPerYear}); return {name:'Thuận lợi cho BEV',assumptions:{...cf,ownershipYears:usage.years},...r.diff,tcoIce:r.ice.tcoNominal,tcoBev:r.bev.tcoNominal}; })(),
    (() => { const i={...params.vehicles.ice,energyPrice:params.vehicles.ice.energyPrice*ca.fuelPriceMultiplier}; const b={...params.vehicles.bev,energyPrice:params.vehicles.bev.energyPrice*ca.electricityPriceMultiplier,publicPrice:params.vehicles.bev.publicPrice*ca.electricityPriceMultiplier,residualRate:ca.bevResaleRate,registrationRate:ca.bevRegistrationRate,publicShare:ca.publicShare}; const r=compare(i,b,{...usage,kmPerYear:ca.kmPerYear}); return {name:'Bất lợi cho BEV',assumptions:{...ca,ownershipYears:usage.years},...r.diff,tcoIce:r.ice.tcoNominal,tcoBev:r.bev.tcoNominal}; })()
  ];
  const annualRows = Array.from({length:10},(_,idx)=>{
    const y=idx+1;
    const oneI=computeVehicleTco(params.vehicles.ice,'ice',{...usage,years:y},{years:y});
    const oneB=computeVehicleTco(params.vehicles.bev,'bev',{...usage,years:y},{years:y});
    const ageI=computeVehicleTco(params.vehicles.ice,'ice',{...usage,years:y},{years:y,includeAgeCurve:true,resaleCurve:params.resaleCurves.ice});
    const ageB=computeVehicleTco(params.vehicles.bev,'bev',{...usage,years:y},{years:y,includeAgeCurve:true,resaleCurve:params.resaleCurves.bev});
    return {year:y, original:{ice:oneI.tcoNominal,bev:oneB.tcoNominal}, ageCurve:{ice:ageI.tcoNominal,bev:ageB.tcoNominal}, annualCosts:{ice:oneI.yearly.at(-1),bev:oneB.yearly.at(-1)}};
  });
  const eIce=emissions(params.vehicles.ice,'ice',usage), eBev=emissions(params.vehicles.bev,'bev',usage);
  return {
    meta:{...params.meta,engineVersion:ENGINE_VERSION,units:{distance:'km',energyFuel:'L',energyElectric:'kWh',money:'VND',costPerKm:'VND/km',emissions:'kg CO2/year',emissionsIntensity:'g CO2/km'},assumptions:{...usage},notes:['Kịch bản gốc giữ tỷ lệ thanh lý TV4 55%/45%.','Đường cong thanh lý 10 năm là giả định mô phỏng được phê duyệt bổ sung.','TTW không bao gồm phát thải tại nhà máy điện.']},
    base:{ice:base.ice,bev:base.bev,diff:base.diff,breakEven:base.breakEven,breakEvenKm:{km:base.breakEven.breakEvenKm,status:base.breakEven.status}},
    noEvRegistrationExemption:{ice:noEvTax.ice,bev:noEvTax.bev,diff:noEvTax.diff,breakEven:noEvTax.breakEven},
    yearly10:annualRows,
    extended10:{ice:extended10.ice,bev:extended10.bev,diff:extended10.diff,breakEven:extended10.breakEven},
    sensitivity, matrix27:matrix, combined,
    emissions:{ice:eIce,bev:eBev,ownershipPeriodYears:usage.years,ownershipPeriod:{iceTtwKg:eIce.annualCo2Kg*usage.years,bevTtwKg:eBev.annualCo2Kg*usage.years,bevGridIndirectKg:eBev.gridCo2Kg*usage.years},comparison:{ttwAvoidedKgPerYear:eIce.annualCo2Kg-eBev.annualCo2Kg,bevGridIndirectKgPerYear:eBev.gridCo2Kg},factors:{gasolineKgCo2PerLiter:usage.gasolineFactorKgPerLiter,gridKgCo2PerKwh:usage.electricityGridFactorKgPerKwh,label:'Giả định mô phỏng'}},
    costComposition:{ice:{upfront:base.ice.upfront.total,energy:base.ice.yearly.reduce((s,r)=>s+r.energy,0),maintenance:base.ice.yearly.reduce((s,r)=>s+r.maintenance,0),tires:base.ice.yearly.reduce((s,r)=>s+r.tires,0),insurance:base.ice.yearly.reduce((s,r)=>s+r.insurance,0),fixed:base.ice.yearly.reduce((s,r)=>s+r.fixed,0),battery:base.ice.yearly.reduce((s,r)=>s+r.battery,0),resale:-base.ice.resale},bev:{upfront:base.bev.upfront.total,energy:base.bev.yearly.reduce((s,r)=>s+r.energy,0),maintenance:base.bev.yearly.reduce((s,r)=>s+r.maintenance,0),tires:base.bev.yearly.reduce((s,r)=>s+r.tires,0),insurance:base.bev.yearly.reduce((s,r)=>s+r.insurance,0),fixed:base.bev.yearly.reduce((s,r)=>s+r.fixed,0),battery:base.bev.yearly.reduce((s,r)=>s+r.battery,0),resale:-base.bev.resale}}
  };
}
export { DEFAULT_PARAMS };
