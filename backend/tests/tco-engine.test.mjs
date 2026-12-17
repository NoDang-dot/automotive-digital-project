import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PARAMS as P, compare, runAll, computeVehicleTco, energyCostPerKm, emissions } from '../src/services/tco-engine.mjs';
const U=P.usage, I=P.vehicles.ice, B=P.vehicles.bev;

test('base TCO reproduces TV4 checkpoints within 1 VND',()=>{
 const r=compare(I,B,U);
 assert.ok(Math.abs(r.ice.tcoNominal-566587748)<1);
 assert.ok(Math.abs(r.bev.tcoNominal-485759843)<1);
 assert.ok(Math.abs(r.ice.tcoNpv-598001441)<1);
 assert.ok(Math.abs(r.bev.tcoNpv-526661532)<1);
});
test('energy per km matches the SSOT examples',()=>{
 assert.ok(Math.abs(energyCostPerKm(I,'ice')-1463.688)<0.01);
 assert.ok(Math.abs(energyCostPerKm(B,'bev')-574.0149)<0.02);
});
test('initially cheaper BEV has immediate break-even but keeps the full curve',()=>{
 const r=compare(I,B,U); assert.equal(r.breakEven.status,'IMMEDIATE'); assert.equal(r.breakEven.breakEvenYear,0); assert.equal(r.breakEven.series.length,6);
});
test('12% BEV registration tax yields break-even near 2.57 years',()=>{
 const r=compare(I,{...B,registrationRate:.12},U); assert.ok(Math.abs(r.breakEven.exactYear-2.57)<0.02);
});
test('zero annual distance is rejected by TCO model',()=>{
 assert.throws(()=>compare(I,B,{...U,kmPerYear:0}),/kmPerYear/);
});
test('negative or non-finite price is rejected',()=>{
 assert.throws(()=>compare({...I,energyPrice:-1},B,U),/energyPrice/);
 assert.throws(()=>compare(I,{...B,energyPrice:NaN},U),/energyPrice/);
});
test('ownership horizon must be between 1 and 10 years',()=>{
 assert.throws(()=>computeVehicleTco(I,'ice',U,{years:0}),/years/);
 assert.throws(()=>computeVehicleTco(I,'ice',U,{years:11}),/years/);
});
test('TCO_NPV equals nominal TCO when discount rate is zero',()=>{
 const r=compare(I,B,{...U,discountRate:0}); assert.ok(Math.abs(r.ice.tcoNpv-r.ice.tcoNominal)<1e-6); assert.ok(Math.abs(r.bev.tcoNpv-r.bev.tcoNominal)<1e-6);
});
test('battery replacement is included in year 8, not year 5',()=>{
 const five=computeVehicleTco(B,'bev',{...U,years:5},{years:5});
 const eight=computeVehicleTco(B,'bev',{...U,years:8},{years:8});
 assert.equal(five.yearly[4].battery,0); assert.equal(eight.yearly[7].battery,150000000);
});
test('TTW and grid indirect emissions are separated',()=>{
 const i=emissions(I,'ice',U), b=emissions(B,'bev',U);
 assert.ok(i.annualCo2Kg>0); assert.equal(b.annualCo2Kg,0); assert.ok(b.gridCo2Kg>0);
});
test('27-case sensitivity matrix is generated',()=>{
 const r=runAll(); assert.equal(r.matrix27.length,27); assert.equal(r.yearly10.length,10); assert.equal(r.sensitivity.length,7);
});
test('no NaN or Infinity in serializable core output',()=>{
 const text=JSON.stringify(runAll()); assert.ok(!text.includes('null')); assert.ok(!/NaN|Infinity/.test(text));
});
test('3-year and 8-year legacy checkpoints reproduce TV4',()=>{
 const r3=compare(I,B,{...U,years:3},{years:3});
 const r8=compare(I,B,{...U,years:8},{years:8});
 assert.ok(Math.abs(r3.ice.tcoNominal-456760546)<1);
 assert.ok(Math.abs(r3.bev.tcoNominal-416142303)<1);
 assert.ok(Math.abs(r8.ice.tcoNominal-740724901)<1);
 assert.ok(Math.abs(r8.bev.tcoNominal-741997951)<1);
});
test('high BEV electricity cost and higher initial investment can yield no payback',()=>{
 const r=compare(I,{...B,registrationRate:.12,energyPrice:50000,publicPrice:50000},U);
 assert.equal(r.breakEven.exactYear,null);
 assert.equal(r.breakEven.status,'NO_PAYBACK_UNDER_ASSUMPTIONS');
});
test('resale age curve is separate from original TV4 constant residual assumption',()=>{
 const all=runAll();
 assert.equal(all.yearly10.length,10);
 assert.notEqual(all.yearly10[7].original.bev,all.yearly10[7].ageCurve.bev);
 assert.equal(all.base.bev.resaleRate,.45);
});
test('annual CO2 estimates use TTW and show indirect grid estimate separately',()=>{
 const all=runAll();
 assert.equal(all.emissions.ice.scope,'TTW');
 assert.ok(Math.abs(all.emissions.ice.annualCo2Kg-2411.64)<1e-8);
 assert.equal(all.emissions.bev.annualCo2Kg,0);
 assert.ok(all.emissions.bev.gridCo2Kg>0);
});
test('scenario engine rejects null and missing model parameters',()=>{
 assert.throws(()=>compare({...I,consumption:null},B,U),/consumption/);
 assert.throws(()=>compare(I,B,{...U,discountRate:NaN}),/discountRate/);
});
test('annual energy and maintenance escalation follow their configured growth rates',()=>{
 const r=computeVehicleTco(I,'ice',U,{years:2});
 assert.ok(Math.abs(r.yearly[1].energy/r.yearly[0].energy-1.04)<1e-10);
 assert.ok(Math.abs(r.yearly[1].maintenance/r.yearly[0].maintenance-1.06)<1e-10);
});
test('sensitivity ranking is descending and 27 scenario cells are unique',()=>{
 const r=runAll();
 for(let i=1;i<r.sensitivity.length;i++)assert.ok(r.sensitivity[i-1].swing>=r.sensitivity[i].swing);
 const keys=new Set(r.matrix27.map(x=>`${x.fuelFactor}|${x.electricityFactor}|${x.kmPerYear}`));
 assert.equal(keys.size,27);
});
test('approved resale and electricity sensitivity ranges reproduce TV4 swing checkpoints',()=>{
 const r=runAll();
 const bev=r.sensitivity.find(x=>x.key==='residualBEV');
 const ice=r.sensitivity.find(x=>x.key==='residualICE');
 const elec=r.sensitivity.find(x=>x.key==='electricityPrice');
 assert.ok(Math.abs(bev.swing-105800000)<1);
 assert.ok(Math.abs(ice.swing-97800000)<1);
 assert.ok(Math.abs(elec.swing-18654298)<100);
});
test('break-even exposes simple annual and variable-only estimates separately from exact cash-flow payback',()=>{
 const r=compare(I,{...B,registrationRate:.12},U);
 assert.ok(r.breakEven.simpleYear>0);
 assert.ok(r.breakEven.simpleKm>0);
 assert.ok(r.breakEven.variableOnlyKm>0);
 assert.ok(r.breakEven.exactYear>0);
});
