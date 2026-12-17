const base=process.env.API_BASE_URL||'http://localhost:3000/api';
const stamp=Date.now().toString().slice(-8);
let passed=0;
async function call(method,path,{token,body,expected=200}={}){
 const res=await fetch(base+path,{method,headers:{...(token?{Authorization:`Bearer ${token}`}:{ }),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 const json=await res.json().catch(()=>({}));
 if(res.status!==expected)throw new Error(`${method} ${path}: expected ${expected}, got ${res.status} (${json.message||'no message'})`);
 passed++;return {res,json};
}
const a=await call('POST','/auth/register',{expected:201,body:{full_name:'Integration Runner',email:`integration-${stamp}@example.test`,password:'IntegrationPass123'}});
const login=await call('POST','/auth/login',{body:{email:`integration-${stamp}@example.test`,password:'IntegrationPass123'}});
const token=login.json.data.token;
const ice=await call('POST','/vehicles',{token,expected:201,body:{vehicle_name:'ICE Test Car',vehicle_type:'Xăng',license_plate:`IT-${stamp}-I`,purchase_price:100000000,fuel_consumption:6.5}});
const bev=await call('POST','/vehicles',{token,expected:201,body:{vehicle_name:'BEV Test Car',vehicle_type:'Điện',license_plate:`IT-${stamp}-E`,purchase_price:120000000,electric_consumption:13.5,battery_capacity:37}});
const tripBody=(vehicle_id,km)=>({vehicle_id,start_location:'Điểm A',end_location:'Điểm B',start_time:'2026-12-17 08:00:00',end_time:'2026-12-17 09:00:00',distance:km});
const t1=await call('POST','/trips',{token,expected:201,body:tripBody(ice.json.data.vehicle_id,120)});
const t2=await call('POST','/trips',{token,expected:201,body:tripBody(bev.json.data.vehicle_id,120)});
const id1=t1.json.data.trip_id,id2=t2.json.data.trip_id;
for(const [id,type,amount] of [[id1,'Xăng',156000],[id1,'Cầu đường',30000],[id1,'Gửi xe',10000],[id2,'Sạc điện',60000],[id2,'Cầu đường',30000],[id2,'Gửi xe',10000]]) await call('POST',`/trips/${id}/expenses`,{token,expected:201,body:{expense_type:type,amount,description:'Integration fixture'}});
await call('POST',`/trips/${id1}/settlement/finalize`,{token});
await call('POST',`/trips/${id2}/settlement/finalize`,{token});
const sum=await call('GET','/dashboard/summary?from=2026-12-01&to=2026-12-31&group=month',{token});
const byType=sum.json.data.by_type;
if(byType['Xăng']?.cost_per_km!==1633||byType['Điện']?.cost_per_km!==833)throw new Error('Dashboard cost/km mismatch against 120-km fixture');
passed++;
const second=await call('POST','/auth/register',{expected:201,body:{full_name:'Isolation Test',email:`isolation-${stamp}@example.test`,password:'IntegrationPass123'}});
const secondLogin=await call('POST','/auth/login',{body:{email:`isolation-${stamp}@example.test`,password:'IntegrationPass123'}});
await call('GET',`/trips/${id1}`,{token:secondLogin.json.data.token,expected:404});
await call('GET','/auth/profile',{expected:401});
const third=await call('POST','/trips',{token,expected:201,body:tripBody(ice.json.data.vehicle_id,40)});
const tid=third.json.data.trip_id;
await call('POST',`/trips/${tid}/expenses`,{token,expected:201,body:{expense_type:'Xăng',amount:5000}});
const concurrent=await Promise.all([
 fetch(`${base}/trips/${tid}/settlement/finalize`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:'{}'}),
 fetch(`${base}/trips/${tid}/settlement/finalize`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:'{}'})
]);
const statuses=concurrent.map(x=>x.status).sort();if(statuses[0]!==200||statuses[1]!==409)throw new Error(`Concurrent finalize expected [200,409], got ${statuses}`);passed++;
await call('POST',`/trips/${tid}/settlement/reopen`,{token});
await call('GET',`/trips/${tid}/settlement/history`,{token});
console.log(JSON.stringify({status:'PASS',checks:passed,fixture:{iceCostPerKm:byType['Xăng'].cost_per_km,bevCostPerKm:byType['Điện'].cost_per_km},note:'Run only against a disposable MySQL test database.'},null,2));
