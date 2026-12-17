"""Independent Python implementation of the approved SSOT TCO/CO2 equations."""
from __future__ import annotations
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PARAMS = json.loads((ROOT / 'model' / 'scenarios.json').read_text(encoding='utf-8'))
ENGINE_VERSION = '1.0.0-python-independent'


def _positive(name, value, allow_zero=False):
    if value is None or isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f'{name} must be a finite number')
    import math
    if not math.isfinite(value) or (value < 0 if allow_zero else value <= 0):
        raise ValueError(f'{name} is outside the valid range')
    return float(value)


def validate(ice, bev, usage):
    for name, v in [('ice', ice), ('bev', bev)]:
        for key in ('price', 'consumption', 'consumptionFactor', 'energyPrice', 'maintenanceAnnual', 'tirePrice', 'tireLifetimeKm'):
            _positive(f'{name}.{key}', v.get(key), key in ('maintenanceAnnual', 'tirePrice', 'energyPrice'))
        for key in ('registrationRate', 'residualRate', 'insuranceDepreciation'):
            x = _positive(f'{name}.{key}', v.get(key), True)
            if x > (2 if key == 'registrationRate' else 1):
                raise ValueError(f'{name}.{key} exceeds limit')
    _positive('usage.kmPerYear', usage.get('kmPerYear'))
    _positive('usage.years', usage.get('years'))
    if usage['years'] > 10:
        raise ValueError('usage.years must be <= 10')
    if not 0 <= usage['discountRate'] <= 1:
        raise ValueError('usage.discountRate must be in [0,1]')


def energy_per_km(v, kind):
    real = v['consumption'] * v['consumptionFactor']
    if kind == 'ice':
        return real * v['energyPrice'] / 100
    pe = v['energyPrice'] * (1-v['publicShare']) + v['publicPrice'] * v['publicShare']
    return real * pe / (100*v['chargingEfficiency'])


def compute_vehicle(v, kind, usage, years=None, resale_rate=None, curve=None):
    years = int(years or usage['years'])
    upfront = v['price']*(1+v['registrationRate']) + usage['plateFee'] + v.get('chargerInstallation', 0)
    real = v['consumption'] * v['consumptionFactor']
    pe = v['energyPrice'] if kind == 'ice' else v['energyPrice']*(1-v['publicShare']) + v['publicPrice']*v['publicShare']
    yearly=[]; nominal_ops=0.0; discounted_ops=0.0
    for y in range(1, years+1):
        energy = usage['kmPerYear']*real/100*pe*(1+usage['energyGrowth'])**(y-1)
        if kind == 'bev': energy /= v['chargingEfficiency']
        maintenance = v['maintenanceAnnual']*(1+usage['maintenanceGrowth'])**(y-1)
        tires = usage['kmPerYear']*v['tirePrice']/v['tireLifetimeKm']
        insurance = v['price']*usage['insuranceRate']*(1-v['insuranceDepreciation'])**(y-1)
        fixed = usage['roadFeeAnnual']+usage['inspectionFee']/usage['inspectionCycleYears']+usage['parkingMonthly']*12
        battery = v.get('batteryReplacementCost',0) if kind == 'bev' and v.get('batteryReplacementYear') == y else 0
        total = energy+maintenance+tires+insurance+fixed+battery
        yearly.append({'year':y,'energy':energy,'maintenance':maintenance,'tires':tires,'insurance':insurance,'fixed':fixed,'battery':battery,'total':total})
        nominal_ops += total; discounted_ops += total/(1+usage['discountRate'])**y
    rv_rate = curve[years-1] if curve else (v['residualRate'] if resale_rate is None else resale_rate)
    resale = v['price']*rv_rate
    tco = upfront+nominal_ops-resale
    npv = upfront+discounted_ops-resale/(1+usage['discountRate'])**years
    km_total=usage['kmPerYear']*years
    e_km=energy_per_km(v,kind)
    return {'id':v['id'],'name':v['name'],'upfront':{'total':upfront},'tcoNominal':tco,'tcoNpv':npv,'tcoPerKm':tco/km_total if km_total else None,'energyPerKm':e_km,'resale':resale,'resaleRate':rv_rate,'variablePerKm':e_km+v['tirePrice']/v['tireLifetimeKm'],'yearly':yearly,'totalKm':km_total}


def compare(ice, bev, usage, years=None, ice_resale=None, bev_resale=None, ice_curve=None, bev_curve=None):
    validate(ice, bev, usage)
    n=years or usage['years']
    a=compute_vehicle(ice,'ice',usage,n,ice_resale,ice_curve)
    b=compute_vehicle(bev,'bev',usage,n,bev_resale,bev_curve)
    delta=b['tcoNominal']-a['tcoNominal']; delta_i=b['upfront']['total']-a['upfront']['total']
    series=[{'year':0,'balance':delta_i}]; balance=delta_i; exact=None; year=None
    if delta_i<=0:
        exact=0.0; year=0
    else:
        for idx,(ra,rb) in enumerate(zip(a['yearly'],b['yearly'])):
            prev=balance; balance += rb['total']-ra['total']; series.append({'year':idx+1,'balance':balance})
            if prev>0 and balance<=0:
                exact=idx+prev/(prev-balance); year=idx+1; break
    be={'breakEvenYear':year,'exactYear':exact,'breakEvenKm':None if exact is None else exact*usage['kmPerYear'],'status':'IMMEDIATE' if exact==0 else ('REACHED' if exact is not None else 'NOT_WITHIN_PERIOD'),'deltaInitial':delta_i,'deltaVariablePerKm':a['variablePerKm']-b['variablePerKm'],'series':series}
    return {'ice':a,'bev':b,'diff':{'tcoNominal':delta,'tcoNpv':b['tcoNpv']-a['tcoNpv'],'winner':'BEV' if delta<0 else ('ICE' if delta>0 else 'EQUAL'),'saving':-delta,'savingPercent':-delta/a['tcoNominal']*100 if a['tcoNominal'] else None},'breakEven':be}


def emissions(v, kind, usage):
    real=v['consumption']*v['consumptionFactor']; km=usage['kmPerYear']
    if kind=='ice':
        liters=km*real/100; kg=liters*usage['gasolineFactorKgPerLiter']
        return {'scope':'TTW','annualEnergy':liters,'annualCo2Kg':kg,'co2GramsPerKm':kg*1000/km,'factorLabel':'Giả định mô phỏng'}
    grid=km*real/(100*v['chargingEfficiency']); grid_kg=grid*usage['electricityGridFactorKgPerKwh']
    return {'scope':'TTW','annualEnergy':0,'annualCo2Kg':0,'co2GramsPerKm':0,'gridKwh':grid,'gridCo2Kg':grid_kg,'gridCo2GramsPerKm':grid_kg*1000/km,'factorLabel':'Giả định mô phỏng – không phải hệ số chính thức của Việt Nam'}


def run_all(params=None):
    p=params or PARAMS; u=p['usage']; ice=p['vehicles']['ice']; bev=p['vehicles']['bev']
    base=compare(ice,bev,u)
    yearly=[]
    for y in range(1,11):
        orig=compare(ice,bev,{**u,'years':y},years=y)
        age=compare(ice,bev,{**u,'years':y},years=y,ice_curve=p['resaleCurves']['ice'],bev_curve=p['resaleCurves']['bev'])
        yearly.append({'year':y,'original':{'ice':orig['ice']['tcoNominal'],'bev':orig['bev']['tcoNominal']},'ageCurve':{'ice':age['ice']['tcoNominal'],'bev':age['bev']['tcoNominal']},'annualCosts':{'ice':orig['ice']['yearly'][-1],'bev':orig['bev']['yearly'][-1]}})
    no_tax=compare(ice,{**bev,'registrationRate':0.12},u)
    sensitivity=[]
    defs=[('fuelPrice','Giá xăng',ice['energyPrice']*.8,ice['energyPrice']*1.2),('electricityPrice','Giá điện',bev['energyPrice']*.8,bev['energyPrice']*1.2),('kmPerYear','Quãng đường/năm',9000,21000),('maintenanceICE','Bảo dưỡng xe xăng',ice['maintenanceAnnual']*.7,ice['maintenanceAnnual']*1.3),('residualICE','Tỷ lệ bán lại xe xăng',0,1),('residualBEV','Tỷ lệ bán lại xe điện',0,1),('discountRate','Lãi suất chiết khấu',0,.12)]
    for key,label,low,high in defs:
        def calc(val):
            i=dict(ice); b=dict(bev); uu=dict(u)
            if key=='fuelPrice': i['energyPrice']=val
            elif key=='electricityPrice': b['energyPrice']=val
            elif key=='kmPerYear': uu['kmPerYear']=val
            elif key=='maintenanceICE': i['maintenanceAnnual']=val
            elif key=='residualICE': i['residualRate']=val
            elif key=='residualBEV': b['residualRate']=val
            elif key=='discountRate': uu['discountRate']=val
            r=compare(i,b,uu)
            return r['diff']['tcoNpv'] if key=='discountRate' else r['diff']['tcoNominal']
        lo,hi=calc(low),calc(high); sensitivity.append({'key':key,'label':label,'low':low,'high':high,'lowDelta':lo,'highDelta':hi,'swing':abs(hi-lo)})
    sensitivity.sort(key=lambda x:x['swing'],reverse=True)
    matrix=[]
    for fx in (.8,1,1.2):
        for ex in (.8,1,1.2):
            for km in (10000,15000,25000):
                i={**ice,'energyPrice':ice['energyPrice']*fx}; b={**bev,'energyPrice':bev['energyPrice']*ex,'publicPrice':bev['publicPrice']*ex}
                r=compare(i,b,{**u,'kmPerYear':km})
                matrix.append({'fuelFactor':fx,'electricityFactor':ex,'kmPerYear':km,'tcoIce':r['ice']['tcoNominal'],'tcoBev':r['bev']['tcoNominal'],'delta':r['diff']['tcoNominal'],'winner':r['diff']['winner']})
    return {'meta':{'engineVersion':ENGINE_VERSION,'priceReferenceDate':p['meta']['priceReferenceDate'],'currency':'VND','units':{'distance':'km','fuel':'L','electricity':'kWh','money':'VND','costPerKm':'VND/km','emissions':'kg CO2/year'},'assumptions':u},'base':base,'noEvRegistrationExemption':no_tax,'yearly10':yearly,'extended10':compare(ice,bev,{**u,'years':10},years=10,ice_curve=p['resaleCurves']['ice'],bev_curve=p['resaleCurves']['bev']),'sensitivity':sensitivity,'matrix27':matrix,'emissions':{'ice':emissions(ice,'ice',u),'bev':emissions(bev,'bev',u),'factors':{'gasolineKgCo2PerLiter':u['gasolineFactorKgPerLiter'],'gridKgCo2PerKwh':u['electricityGridFactorKgPerKwh'],'label':'Giả định mô phỏng'}}}


def sensitivity_analysis(params=None):
    p=params or PARAMS; i0=p['vehicles']['ice']; b0=p['vehicles']['bev']; u0=p['usage']; sr=p['sensitivityRanges']
    defs=[
      ('fuelPrice','Giá xăng',i0['energyPrice']*sr['fuelPriceMultipliers'][0],i0['energyPrice']*sr['fuelPriceMultipliers'][1]),
      ('electricityPrice','Giá điện',b0['energyPrice']*sr['electricityPriceMultipliers'][0],b0['energyPrice']*sr['electricityPriceMultipliers'][1]),
      ('kmPerYear','Quãng đường/năm',*sr['annualDistanceKm']),
      ('maintenanceICE','Bảo dưỡng xe xăng',i0['maintenanceAnnual']*sr['iceMaintenanceMultipliers'][0],i0['maintenanceAnnual']*sr['iceMaintenanceMultipliers'][1]),
      ('residualICE','Tỷ lệ bán lại xe xăng',*sr['iceResaleRate']),
      ('residualBEV','Tỷ lệ bán lại xe điện',*sr['bevResaleRate']),
      ('discountRate','Lãi suất chiết khấu',*sr['discountRate'])]
    results=[]
    for key,label,low,high in defs:
        def calc(value):
            i=dict(i0); b=dict(b0); u=dict(u0)
            if key=='fuelPrice': i['energyPrice']=value
            elif key=='electricityPrice':
                factor=value/b0['energyPrice']; b['energyPrice']=value; b['publicPrice']=b0['publicPrice']*factor
            elif key=='kmPerYear': u['kmPerYear']=value
            elif key=='maintenanceICE': i['maintenanceAnnual']=value
            elif key=='residualICE': i['residualRate']=value
            elif key=='residualBEV': b['residualRate']=value
            elif key=='discountRate': u['discountRate']=value
            r=compare(i,b,u)
            return r['diff']['tcoNpv'] if key=='discountRate' else r['diff']['tcoNominal']
        lo,hi=calc(low),calc(high)
        results.append({'key':key,'label':label,'low':low,'high':high,'lowDelta':lo,'highDelta':hi,'swing':abs(hi-lo)})
    return sorted(results,key=lambda x:x['swing'],reverse=True)
