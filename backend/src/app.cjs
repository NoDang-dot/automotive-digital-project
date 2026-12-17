'use strict';
require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const fs = require('node:fs');
const path = require('node:path');

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use((req,res,next)=>{const started=Date.now();res.on('finish',()=>console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now()-started}ms`));next();});
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'automotive_db', waitForConnections: true,
  connectionLimit: 10, timezone: '+07:00', decimalNumbers: true, dateStrings: true, charset: 'utf8mb4'
});
const fail = (status, message, code) => Object.assign(new Error(message), { status, code });
const ok = (res, data, message='Thành công', status=200) => res.status(status).json({ success: true, message, data });
const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
const positiveId = v => { if (!/^[1-9]\d{0,9}$/.test(String(v)) || Number(v)>2147483647) throw fail(400,'Mã định danh không hợp lệ'); return Number(v); };
const num = (v,name,{min=0,exclusive=false,max=Number.MAX_SAFE_INTEGER}={}) => {
  if (v===null || v===undefined || v==='' || !Number.isFinite(Number(v)) || (exclusive ? Number(v)<=min : Number(v)<min) || Number(v)>max) throw fail(400,`${name} không hợp lệ`);
  return Number(v);
};
const dateOk = v => typeof v==='string' && /^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/.test(v) && !Number.isNaN(Date.parse(v));
const validYmd = v => { if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v; };
const expenseTypes = ['Xăng','Sạc điện','Cầu đường','Gửi xe','Bảo dưỡng','Khác'];
const parseJsonColumn = value => typeof value === 'string' ? JSON.parse(value) : value;
const auth = asyncRoute(async (req,res,next) => {
  const raw=req.headers.authorization||''; const token=raw.startsWith('Bearer ')?raw.slice(7):'';
  if (!token) throw fail(401,'Cần đăng nhập');
  try { const payload=jwt.verify(token,process.env.JWT_SECRET); req.user={user_id:positiveId(payload.user_id)}; next(); }
  catch(e) { if(e.status) throw e; throw fail(401,'Token không hợp lệ hoặc đã hết hạn'); }
});
const ownVehicle = async (uid,id,conn=pool) => { const [r]=await conn.execute('SELECT * FROM vehicles WHERE vehicle_id=? AND user_id=?',[id,uid]); if(!r.length) throw fail(404,'Không tìm thấy phương tiện'); return r[0]; };
const ownTrip = async (uid,id,conn=pool,lock=false) => { const [r]=await conn.execute(`SELECT t.*,v.vehicle_type,v.vehicle_name FROM trips t JOIN vehicles v ON v.vehicle_id=t.vehicle_id AND v.user_id=t.user_id WHERE t.trip_id=? AND t.user_id=? ${lock?'FOR UPDATE':''}`,[id,uid]); if(!r.length) throw fail(404,'Không tìm thấy hành trình'); return r[0]; };

// M0 — Authentication
app.post('/api/auth/register', asyncRoute(async(req,res)=>{
  const full_name=String(req.body.full_name||'').trim(), email=String(req.body.email||'').trim().toLowerCase(), password=String(req.body.password||'');
  if(!full_name||full_name.length>100||!/^\S+@\S+\.\S+$/.test(email)||email.length>150||password.length<8) throw fail(400,'Họ tên, email hoặc mật khẩu không hợp lệ (mật khẩu tối thiểu 8 ký tự)');
  const hash=await bcrypt.hash(password,12);
  try { const [r]=await pool.execute('INSERT INTO users(full_name,email,password) VALUES(?,?,?)',[full_name,email,hash]); ok(res,{user_id:r.insertId,full_name,email},'Đăng ký thành công',201); }
  catch(e){ if(e.code==='ER_DUP_ENTRY') throw fail(409,'Email đã được sử dụng'); throw e; }
}));
app.post('/api/auth/login', asyncRoute(async(req,res)=>{
  const email=String(req.body.email||'').trim().toLowerCase(), password=String(req.body.password||'');
  const [rows]=await pool.execute('SELECT user_id,full_name,email,password FROM users WHERE email=?',[email]);
  if(!rows.length||!(await bcrypt.compare(password,rows[0].password))) throw fail(401,'Email hoặc mật khẩu không đúng');
  const token=jwt.sign({user_id:rows[0].user_id},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN||'8h'});
  ok(res,{token,user:{user_id:rows[0].user_id,full_name:rows[0].full_name,email:rows[0].email}},'Đăng nhập thành công');
}));
app.get('/api/auth/profile',auth,asyncRoute(async(req,res)=>{ const [r]=await pool.execute('SELECT user_id,full_name,email,created_at FROM users WHERE user_id=?',[req.user.user_id]); if(!r.length) throw fail(404,'Không tìm thấy tài khoản'); ok(res,r[0]); }));
app.put('/api/auth/profile',auth,asyncRoute(async(req,res)=>{ const name=String(req.body.full_name||'').trim(); if(!name||name.length>100) throw fail(400,'Họ tên không hợp lệ'); await pool.execute('UPDATE users SET full_name=? WHERE user_id=?',[name,req.user.user_id]); ok(res,{full_name:name}); }));
app.put('/api/auth/change-password',auth,asyncRoute(async(req,res)=>{
  const old=String(req.body.current_password||''), next=String(req.body.new_password||''); if(next.length<8) throw fail(400,'Mật khẩu mới tối thiểu 8 ký tự');
  const [r]=await pool.execute('SELECT password FROM users WHERE user_id=?',[req.user.user_id]); if(!r.length||!(await bcrypt.compare(old,r[0].password))) throw fail(401,'Mật khẩu hiện tại không đúng');
  await pool.execute('UPDATE users SET password=? WHERE user_id=?',[await bcrypt.hash(next,12),req.user.user_id]); ok(res,null,'Đổi mật khẩu thành công');
}));

// M1 — Vehicles
app.get('/api/vehicles',auth,asyncRoute(async(req,res)=>{ const [r]=await pool.execute('SELECT * FROM vehicles WHERE user_id=? ORDER BY vehicle_id DESC',[req.user.user_id]); ok(res,r); }));
app.post('/api/vehicles',auth,asyncRoute(async(req,res)=>{
  const b=req.body, type=b.vehicle_type; if(!['Xăng','Điện'].includes(type)) throw fail(400,'vehicle_type phải là Xăng hoặc Điện');
  const name=String(b.vehicle_name||'').trim(), plate=String(b.license_plate||'').trim().toUpperCase(); if(!name||name.length>100||!plate||plate.length>20) throw fail(400,'Tên xe hoặc biển số không hợp lệ');
  const price=num(b.purchase_price??0,'purchase_price'); if(!Number.isInteger(price))throw fail(400,'purchase_price phải là số nguyên VNĐ'); const odo=num(b.odometer??0,'odometer');
  const fuel=type==='Xăng'?(b.fuel_consumption==null?null:num(b.fuel_consumption,'fuel_consumption',{exclusive:true})):null;
  const electric=type==='Điện'?(b.electric_consumption==null?null:num(b.electric_consumption,'electric_consumption',{exclusive:true})):null;
  const battery=type==='Điện'&&b.battery_capacity!=null?num(b.battery_capacity,'battery_capacity',{exclusive:true}):null;
  try { const [r]=await pool.execute(`INSERT INTO vehicles(user_id,vehicle_name,vehicle_type,license_plate,brand,model,manufacture_year,purchase_price,fuel_consumption,electric_consumption,battery_capacity,odometer) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,[req.user.user_id,name,type,plate,b.brand||null,b.model||null,b.manufacture_year||null,price,fuel,electric,battery,odo]); ok(res,{vehicle_id:r.insertId},'Tạo phương tiện thành công',201); }
  catch(e){if(e.code==='ER_DUP_ENTRY') throw fail(409,'Biển số đã tồn tại trong tài khoản'); throw e;}
}));
app.get('/api/vehicles/:id',auth,asyncRoute(async(req,res)=>ok(res,await ownVehicle(req.user.user_id,positiveId(req.params.id)))));
app.put('/api/vehicles/:id',auth,asyncRoute(async(req,res)=>{
  const id=positiveId(req.params.id), b=req.body, current=await ownVehicle(req.user.user_id,id);
  const [locked]=await pool.execute(`SELECT 1 FROM trips t JOIN settlements s ON s.trip_id=t.trip_id AND s.user_id=t.user_id AND s.status='FINAL' WHERE t.vehicle_id=? AND t.user_id=? LIMIT 1`,[id,req.user.user_id]);
  if(locked.length) throw fail(409,'Xe có hành trình FINAL; không thể thay đổi thông số nhận diện');
  const merged={...current,...b};
  if(!['Xăng','Điện'].includes(merged.vehicle_type)) throw fail(400,'vehicle_type phải là Xăng hoặc Điện');
  if(!String(merged.vehicle_name||'').trim()||String(merged.vehicle_name).length>100) throw fail(400,'vehicle_name không hợp lệ');
  if(!String(merged.license_plate||'').trim()||String(merged.license_plate).length>20) throw fail(400,'license_plate không hợp lệ');
  merged.purchase_price=num(merged.purchase_price,'purchase_price'); if(!Number.isInteger(merged.purchase_price))throw fail(400,'purchase_price phải là số nguyên VNĐ'); merged.odometer=num(merged.odometer,'odometer');
  if(merged.manufacture_year!=null && (!Number.isInteger(Number(merged.manufacture_year))||Number(merged.manufacture_year)<1900||Number(merged.manufacture_year)>2100)) throw fail(400,'manufacture_year không hợp lệ');
  if(merged.vehicle_type==='Xăng') { merged.fuel_consumption=merged.fuel_consumption==null?null:num(merged.fuel_consumption,'fuel_consumption',{exclusive:true}); merged.electric_consumption=null; merged.battery_capacity=null; }
  else { merged.electric_consumption=merged.electric_consumption==null?null:num(merged.electric_consumption,'electric_consumption',{exclusive:true}); merged.fuel_consumption=null; merged.battery_capacity=merged.battery_capacity==null?null:num(merged.battery_capacity,'battery_capacity',{exclusive:true}); }
  const fields=['vehicle_name','vehicle_type','license_plate','brand','model','manufacture_year','purchase_price','fuel_consumption','electric_consumption','battery_capacity','odometer'];
  const values=fields.map(k=>merged[k]??null); values.push(id,req.user.user_id);
  try { await pool.execute(`UPDATE vehicles SET ${fields.map(k=>`${k}=?`).join(',')} WHERE vehicle_id=? AND user_id=?`,values); }
  catch(e){if(e.code==='ER_DUP_ENTRY')throw fail(409,'Biển số đã tồn tại trong tài khoản');throw e;}
  ok(res,await ownVehicle(req.user.user_id,id));
}));
app.delete('/api/vehicles/:id',auth,asyncRoute(async(req,res)=>{ const id=positiveId(req.params.id); try{const [r]=await pool.execute('DELETE FROM vehicles WHERE vehicle_id=? AND user_id=?',[id,req.user.user_id]); if(!r.affectedRows) throw fail(404,'Không tìm thấy phương tiện'); ok(res,null,'Đã xóa phương tiện');}catch(e){if(e.code==='ER_ROW_IS_REFERENCED_2')throw fail(409,'Không thể xóa xe còn hành trình phụ thuộc');throw e;} }));

// M2 — Trips
app.get('/api/trips/statistics',auth,asyncRoute(async(req,res)=>{
  const from=req.query.from||'1970-01-01',to=req.query.to||'2999-12-31'; if(!dateOk(from)||!dateOk(to)||from>to) throw fail(400,'Khoảng ngày không hợp lệ');
  if(req.query.group&& !['day','month'].includes(req.query.group))throw fail(400,'group phải là day hoặc month');const group=req.query.group==='day'?'day':'month'; const bucket=group==='day'?"DATE_FORMAT(start_time,'%Y-%m-%d')":"DATE_FORMAT(start_time,'%Y-%m')";
  const [r]=await pool.execute(`SELECT ${bucket} AS period,COUNT(*) AS trips,COALESCE(SUM(distance),0) AS total_km FROM trips WHERE user_id=? AND start_time>=? AND start_time<DATE_ADD(?,INTERVAL 1 DAY) GROUP BY period ORDER BY period`,[req.user.user_id,from,to]); ok(res,r.map(x=>({...x,trips:Number(x.trips),total_km:Number(x.total_km)})));
}));
app.get('/api/trips',auth,asyncRoute(async(req,res)=>{
  const page=req.query.page===undefined?1:Number(req.query.page),limit=req.query.limit===undefined?20:Number(req.query.limit);if(!Number.isInteger(page)||page<1||!Number.isInteger(limit)||limit<1||limit>100)throw fail(400,'page/limit không hợp lệ (limit tối đa 100)');const offset=(page-1)*limit;
  const where=['t.user_id=?'],args=[req.user.user_id];
  if(req.query.vehicle_id){where.push('t.vehicle_id=?');args.push(positiveId(req.query.vehicle_id));}
  if(req.query.from){if(!dateOk(req.query.from))throw fail(400,'from không hợp lệ');where.push('t.start_time>=?');args.push(req.query.from);}
  if(req.query.to){if(!dateOk(req.query.to))throw fail(400,'to không hợp lệ');where.push('t.start_time<DATE_ADD(?,INTERVAL 1 DAY)');args.push(req.query.to);}
  if(req.query.search){where.push('(t.start_location LIKE ? OR t.end_location LIKE ?)');args.push(`%${req.query.search}%`,`%${req.query.search}%`);}
  const [r]=await pool.execute(`SELECT t.*,v.vehicle_name,v.vehicle_type,s.status AS settlement_status,s.total_amount FROM trips t JOIN vehicles v ON v.vehicle_id=t.vehicle_id AND v.user_id=t.user_id LEFT JOIN settlements s ON s.trip_id=t.trip_id AND s.user_id=t.user_id WHERE ${where.join(' AND ')} ORDER BY t.start_time DESC LIMIT ? OFFSET ?`,[...args,limit,offset]); ok(res,{rows:r,page,limit});
}));
app.post('/api/trips',auth,asyncRoute(async(req,res)=>{
  const b=req.body,vid=positiveId(b.vehicle_id); await ownVehicle(req.user.user_id,vid);
  if(!b.start_location||!b.end_location||!dateOk(b.start_time)||!dateOk(b.end_time)||Date.parse(b.end_time)<Date.parse(b.start_time)) throw fail(400,'Thông tin địa điểm hoặc thời gian không hợp lệ');
  const d=num(b.distance,'distance',{min:0}); if(b.start_odometer!=null||b.end_odometer!=null){if(b.start_odometer==null||b.end_odometer==null||num(b.end_odometer,'end_odometer')<num(b.start_odometer,'start_odometer')||Math.abs(d-(Number(b.end_odometer)-Number(b.start_odometer)))>.011) throw fail(400,'Cặp công-tơ-mét không hợp lệ hoặc không khớp quãng đường');}
  const [r]=await pool.execute('INSERT INTO trips(vehicle_id,user_id,start_location,end_location,start_time,end_time,distance,start_odometer,end_odometer,note) VALUES(?,?,?,?,?,?,?,?,?,?)',[vid,req.user.user_id,b.start_location,b.end_location,b.start_time,b.end_time,d,b.start_odometer??null,b.end_odometer??null,b.note||null]); ok(res,{trip_id:r.insertId},'Tạo hành trình thành công',201);
}));
app.get('/api/trips/:tripId',auth,asyncRoute(async(req,res)=>ok(res,await ownTrip(req.user.user_id,positiveId(req.params.tripId)))));
app.put('/api/trips/:tripId',auth,asyncRoute(async(req,res)=>{
  const id=positiveId(req.params.tripId), conn=await pool.getConnection();
  try {
    await conn.beginTransaction(); const current=await ownTrip(req.user.user_id,id,conn,true);
    const [s]=await conn.execute("SELECT status FROM settlements WHERE trip_id=? AND user_id=?",[id,req.user.user_id]);
    if(s[0]?.status==='FINAL') throw fail(409,'Hành trình FINAL không thể sửa');
    const b=req.body, merged={...current,...b};
    if(b.vehicle_id!=null) await ownVehicle(req.user.user_id,positiveId(b.vehicle_id),conn);
    if(!String(merged.start_location||'').trim()||!String(merged.end_location||'').trim()||!dateOk(String(merged.start_time))||!dateOk(String(merged.end_time))||Date.parse(merged.end_time)<Date.parse(merged.start_time)) throw fail(400,'Địa điểm hoặc thời gian hành trình không hợp lệ');
    merged.distance=num(merged.distance,'distance',{min:0});
    if(merged.start_odometer!=null||merged.end_odometer!=null){if(merged.start_odometer==null||merged.end_odometer==null||num(merged.end_odometer,'end_odometer')<num(merged.start_odometer,'start_odometer')||Math.abs(merged.distance-(Number(merged.end_odometer)-Number(merged.start_odometer)))>.011) throw fail(400,'Cặp công-tơ-mét không khớp quãng đường');}
    if(merged.note!=null&&String(merged.note).length>2000) throw fail(400,'Ghi chú hành trình tối đa 2.000 ký tự');
    if(Number(merged.vehicle_id)!==Number(current.vehicle_id)){const [energyRows]=await conn.execute('SELECT expense_type FROM expenses WHERE trip_id=? AND user_id=? AND expense_type IN (\'Xăng\',\'Sạc điện\')',[id,req.user.user_id]);const target=await ownVehicle(req.user.user_id,positiveId(merged.vehicle_id),conn);if(energyRows.some(x=>(x.expense_type==='Xăng'&&target.vehicle_type!=='Xăng')||(x.expense_type==='Sạc điện'&&target.vehicle_type!=='Điện')))throw fail(422,'Không thể đổi xe vì loại chi năng lượng hiện có không phù hợp');}
    const fields=['vehicle_id','start_location','end_location','start_time','end_time','distance','start_odometer','end_odometer','note'];
    const values=fields.map(k=>merged[k]??null);values.push(id,req.user.user_id);
    await conn.execute(`UPDATE trips SET ${fields.map(k=>`${k}=?`).join(',')} WHERE trip_id=? AND user_id=?`,values);
    await conn.commit(); ok(res,await ownTrip(req.user.user_id,id));
  } catch(e){await conn.rollback();throw e;} finally{conn.release();}
}));
app.delete('/api/trips/:tripId',auth,asyncRoute(async(req,res)=>{const id=positiveId(req.params.tripId); await ownTrip(req.user.user_id,id); try{const [r]=await pool.execute('DELETE FROM trips WHERE trip_id=? AND user_id=?',[id,req.user.user_id]); if(!r.affectedRows)throw fail(404,'Không tìm thấy hành trình'); ok(res,null,'Đã xóa hành trình');}catch(e){if(e.code==='ER_ROW_IS_REFERENCED_2')throw fail(409,'Không thể xóa hành trình còn khoản chi hoặc quyết toán');throw e;}}));

// M3 — Expenses and transactional settlements
async function expenseSnapshot(conn,uid,tripId){
  const [t]=await conn.execute('SELECT t.distance,v.vehicle_type FROM trips t JOIN vehicles v ON v.vehicle_id=t.vehicle_id AND v.user_id=t.user_id WHERE t.trip_id=? AND t.user_id=?',[tripId,uid]); if(!t.length)throw fail(404,'Không tìm thấy hành trình');
  const [rows]=await conn.execute('SELECT * FROM expenses WHERE trip_id=? AND user_id=? ORDER BY expense_id DESC',[tripId,uid]);
  const [settlement]=await conn.execute('SELECT * FROM settlements WHERE trip_id=? AND user_id=?',[tripId,uid]);
  const groups={};let total=0;for(const r of rows){const n=Number(r.amount);total+=n;groups[r.expense_type]=(groups[r.expense_type]||0)+n;}
  return {trip_id:tripId,...t[0],rows,groups,settlement:settlement[0]||null,total_amount:total,cost_per_km:Number(t[0].distance)>0?Math.round(total/Number(t[0].distance)):null};
}
async function mutateExpense(req,res,action){
  const uid=req.user.user_id,tripId=positiveId(req.params.tripId),conn=await pool.getConnection();
  try{await conn.beginTransaction();const trip=await ownTrip(uid,tripId,conn,true);const [ss]=await conn.execute('SELECT * FROM settlements WHERE trip_id=? AND user_id=? FOR UPDATE',[tripId,uid]);let s=ss[0]||null;if(s?.status==='FINAL')throw fail(409,'Hành trình đã chốt quyết toán');
    if(action==='create'||action==='edit'){
      const b=req.body,type=b.expense_type,amount=num(b.amount,'amount',{min:0,exclusive:true,max:9999999999});if(!Number.isInteger(amount)||!expenseTypes.includes(type))throw fail(400,'Loại chi hoặc số tiền không hợp lệ');const desc=String(b.description||'');if(desc.length>500)throw fail(400,'Ghi chú tối đa 500 ký tự');const quantity=b.quantity==null?null:num(b.quantity,'quantity',{exclusive:true});const unitPrice=b.unit_price==null?null:num(b.unit_price,'unit_price',{exclusive:true});if((quantity===null)!==(unitPrice===null))throw fail(400,'quantity và unit_price phải được nhập cùng nhau');if(quantity!==null&&Math.round(quantity*unitPrice)!==amount)throw fail(422,'amount phải bằng ROUND(quantity × unit_price)');
      if((type==='Xăng'&&trip.vehicle_type!=='Xăng')||(type==='Sạc điện'&&trip.vehicle_type!=='Điện'))throw fail(422,'Loại năng lượng không phù hợp với phương tiện');
      if(action==='create') await conn.execute('INSERT INTO expenses(trip_id,user_id,expense_type,amount,description,quantity,unit_price) VALUES(?,?,?,?,?,?,?)',[tripId,uid,type,amount,desc,quantity,unitPrice]);
      else {const id=positiveId(req.params.id);const [r]=await conn.execute('UPDATE expenses SET expense_type=?,amount=?,description=?,quantity=?,unit_price=? WHERE expense_id=? AND trip_id=? AND user_id=?',[type,amount,desc,quantity,unitPrice,id,tripId,uid]);if(!r.affectedRows)throw fail(404,'Không tìm thấy khoản chi');}
    } else if(action==='remove'){const id=positiveId(req.params.id);const [r]=await conn.execute('DELETE FROM expenses WHERE expense_id=? AND trip_id=? AND user_id=?',[id,tripId,uid]);if(!r.affectedRows)throw fail(404,'Không tìm thấy khoản chi');}
    const snap=await expenseSnapshot(conn,uid,tripId);if(snap.total_amount>9999999999)throw fail(422,'Tổng quyết toán vượt giới hạn');
    if(s) await conn.execute('UPDATE settlements SET total_amount=?,status=\'DRAFT\',finalized_at=NULL WHERE settlement_id=?',[snap.total_amount,s.settlement_id]);
    else await conn.execute('INSERT INTO settlements(user_id,trip_id,total_amount,status) VALUES(?,?,?,\'DRAFT\')',[uid,tripId,snap.total_amount]);
    const out=await expenseSnapshot(conn,uid,tripId);await conn.commit();ok(res,out,action==='create'?'Đã thêm khoản chi':action==='edit'?'Đã cập nhật khoản chi':'Đã xóa khoản chi',action==='create'?201:200);
  }catch(e){await conn.rollback();throw e;}finally{conn.release();}
}
app.get('/api/trips/:tripId/expenses',auth,asyncRoute(async(req,res)=>{const snap=await expenseSnapshot(pool,req.user.user_id,positiveId(req.params.tripId));ok(res,snap);}));
app.post('/api/trips/:tripId/expenses',auth,asyncRoute((req,res)=>mutateExpense(req,res,'create')));
app.put('/api/trips/:tripId/expenses/:id',auth,asyncRoute((req,res)=>mutateExpense(req,res,'edit')));
app.delete('/api/trips/:tripId/expenses/:id',auth,asyncRoute((req,res)=>mutateExpense(req,res,'remove')));
async function settlementAction(req,res,action){
  const uid=req.user.user_id,tid=positiveId(req.params.tripId),conn=await pool.getConnection();
  try{await conn.beginTransaction();await ownTrip(uid,tid,conn,true);const [srows]=await conn.execute('SELECT * FROM settlements WHERE trip_id=? AND user_id=? FOR UPDATE',[tid,uid]);const old=srows[0]||null;const [e]=await conn.execute('SELECT COUNT(*) AS n,COALESCE(SUM(amount),0) AS total FROM expenses WHERE trip_id=? AND user_id=?',[tid,uid]);const count=Number(e[0].n),total=Number(e[0].total);if(total>9999999999)throw fail(422,'Tổng quyết toán vượt giới hạn 9.999.999.999 VNĐ');
    if(action==='FINALIZE'&&count===0)throw fail(409,'Không thể chốt khi chưa có khoản chi');if(action==='FINALIZE'&&old?.status==='FINAL')throw fail(409,'Hành trình đã được chốt');if(action==='REOPEN'&&old?.status!=='FINAL')throw fail(409,'Hành trình chưa ở trạng thái FINAL');
    let sid;if(old){sid=old.settlement_id;await conn.execute('UPDATE settlements SET total_amount=?,status=?,finalized_at=? WHERE settlement_id=?',[total,action==='FINALIZE'?'FINAL':'DRAFT',action==='FINALIZE'?new Date():null,sid]);}
    else{const [r]=await conn.execute('INSERT INTO settlements(user_id,trip_id,total_amount,status,finalized_at) VALUES(?,?,?,\'FINAL\',CURRENT_TIMESTAMP)',[uid,tid,total]);sid=r.insertId;}
    await conn.execute('INSERT INTO settlement_history(settlement_id,user_id,action,old_status,new_status,total_amount) VALUES(?,?,?,?,?,?)',[sid,uid,action,old?.status||null,action==='FINALIZE'?'FINAL':'DRAFT',total]);
    const out=await expenseSnapshot(conn,uid,tid);await conn.commit();ok(res,out,action==='FINALIZE'?'Đã chốt quyết toán':'Đã mở lại quyết toán');
  }catch(e){await conn.rollback();throw e;}finally{conn.release();}
}
app.post('/api/trips/:tripId/settlement/finalize',auth,asyncRoute((req,res)=>settlementAction(req,res,'FINALIZE')));
app.post('/api/trips/:tripId/settlement/reopen',auth,asyncRoute((req,res)=>settlementAction(req,res,'REOPEN')));
app.get('/api/trips/:tripId/settlement/history',auth,asyncRoute(async(req,res)=>{const tid=positiveId(req.params.tripId);await ownTrip(req.user.user_id,tid);const [r]=await pool.execute('SELECT h.* FROM settlement_history h JOIN settlements s ON s.settlement_id=h.settlement_id AND s.user_id=h.user_id WHERE s.trip_id=? AND h.user_id=? ORDER BY h.created_at DESC',[tid,req.user.user_id]);ok(res,r);}));

// M5 — Economics/scenarios and M4/M5 shared JSON contract
let enginePromise;
const getEngine=()=>enginePromise||(enginePromise=import('./services/tco-engine.mjs'));
app.post('/api/economics/compare',auth,asyncRoute(async(req,res)=>{const e=await getEngine();const p=e.DEFAULT_PARAMS;const r=e.compare(req.body.ice_inputs||p.vehicles.ice,req.body.bev_inputs||p.vehicles.bev,{...p.usage,...(req.body.usage_inputs||{})});ok(res,r);}));
app.post('/api/economics/sensitivity',auth,asyncRoute(async(req,res)=>{const e=await getEngine();ok(res,e.runAll().sensitivity);}));
app.get('/api/scenarios',auth,asyncRoute(async(req,res)=>{const [r]=await pool.execute('SELECT scenario_id,scenario_name,annual_distance,ownership_years,discount_rate,engine_version,created_at,updated_at FROM scenarios WHERE user_id=? ORDER BY updated_at DESC',[req.user.user_id]);ok(res,r);}));
app.post('/api/scenarios',auth,asyncRoute(async(req,res)=>{const b=req.body;if(!b.scenario_name||!b.ice_inputs||!b.bev_inputs||!b.usage_inputs)throw fail(400,'Thiếu tên hoặc đầu vào kịch bản');const e=await getEngine();const result=e.compare(b.ice_inputs,b.bev_inputs,{...e.DEFAULT_PARAMS.usage,...b.usage_inputs});const u={...e.DEFAULT_PARAMS.usage,...b.usage_inputs};const [r]=await pool.execute('INSERT INTO scenarios(user_id,scenario_name,annual_distance,ownership_years,discount_rate,ice_inputs,bev_inputs,usage_inputs,result_json,engine_version) VALUES(?,?,?,?,?,?,?,?,?,?)',[req.user.user_id,String(b.scenario_name).slice(0,150),u.kmPerYear,u.years,u.discountRate,JSON.stringify(b.ice_inputs),JSON.stringify(b.bev_inputs),JSON.stringify(u),JSON.stringify(result),e.ENGINE_VERSION]);ok(res,{scenario_id:r.insertId,result},'Đã lưu kịch bản',201);}));
app.get('/api/scenarios/:id',auth,asyncRoute(async(req,res)=>{const [r]=await pool.execute('SELECT * FROM scenarios WHERE scenario_id=? AND user_id=?',[positiveId(req.params.id),req.user.user_id]);if(!r.length)throw fail(404,'Không tìm thấy kịch bản');ok(res,r[0]);}));
app.put('/api/scenarios/:id',auth,asyncRoute(async(req,res)=>{const id=positiveId(req.params.id),b=req.body;const [old]=await pool.execute('SELECT * FROM scenarios WHERE scenario_id=? AND user_id=?',[id,req.user.user_id]);if(!old.length)throw fail(404,'Không tìm thấy kịch bản');const e=await getEngine();const i=b.ice_inputs||parseJsonColumn(old[0].ice_inputs),v=b.bev_inputs||parseJsonColumn(old[0].bev_inputs),u={...e.DEFAULT_PARAMS.usage,...parseJsonColumn(old[0].usage_inputs),...(b.usage_inputs||{})};const result=e.compare(i,v,u);await pool.execute('UPDATE scenarios SET scenario_name=?,annual_distance=?,ownership_years=?,discount_rate=?,ice_inputs=?,bev_inputs=?,usage_inputs=?,result_json=?,engine_version=? WHERE scenario_id=? AND user_id=?',[b.scenario_name||old[0].scenario_name,u.kmPerYear,u.years,u.discountRate,JSON.stringify(i),JSON.stringify(v),JSON.stringify(u),JSON.stringify(result),e.ENGINE_VERSION,id,req.user.user_id]);ok(res,{scenario_id:id,result});}));
app.delete('/api/scenarios/:id',auth,asyncRoute(async(req,res)=>{const [r]=await pool.execute('DELETE FROM scenarios WHERE scenario_id=? AND user_id=?',[positiveId(req.params.id),req.user.user_id]);if(!r.affectedRows)throw fail(404,'Không tìm thấy kịch bản');ok(res,null,'Đã xóa kịch bản');}));

// M4 — Dashboard aggregation, only FINAL settlements contribute to expense KPIs
app.get('/api/dashboard/vehicles',auth,asyncRoute(async(req,res)=>{const [r]=await pool.execute('SELECT vehicle_id,vehicle_name AS name,vehicle_type FROM vehicles WHERE user_id=? ORDER BY vehicle_name',[req.user.user_id]);ok(res,r);}));
app.get('/api/dashboard/summary',auth,asyncRoute(async(req,res)=>{
  const from=req.query.from||'1970-01-01',to=req.query.to||'2999-12-31';if(!validYmd(from)||!validYmd(to)||from>to)throw fail(400,'Khoảng ngày không hợp lệ');if(req.query.group&&!['day','month'].includes(req.query.group))throw fail(400,'group phải là day hoặc month');
  const args=[req.user.user_id,from,to];let vehicleSql='';if(req.query.vehicle_id){vehicleSql=' AND t.vehicle_id=?';args.push(positiveId(req.query.vehicle_id));}
  const [trips]=await pool.execute(`SELECT t.trip_id,t.distance,t.start_time,v.vehicle_type,s.status,s.total_amount FROM trips t JOIN vehicles v ON v.vehicle_id=t.vehicle_id AND v.user_id=t.user_id LEFT JOIN settlements s ON s.trip_id=t.trip_id AND s.user_id=t.user_id WHERE t.user_id=? AND t.start_time>=? AND t.start_time<DATE_ADD(?,INTERVAL 1 DAY)${vehicleSql} ORDER BY t.start_time`,args);
  const [cats]=await pool.execute(`SELECT e.expense_type AS category,SUM(e.amount) AS total FROM expenses e JOIN trips t ON t.trip_id=e.trip_id AND t.user_id=e.user_id JOIN settlements s ON s.trip_id=t.trip_id AND s.user_id=t.user_id AND s.status='FINAL' WHERE t.user_id=? AND t.start_time>=? AND t.start_time<DATE_ADD(?,INTERVAL 1 DAY)${vehicleSql} GROUP BY e.expense_type`,args);
  const group=req.query.group==='day'?'day':'month';if(req.query.group&&!['day','month'].includes(req.query.group))throw fail(400,'group phải là day hoặc month');const out={range:{from,to,group},trips:{total_trips:trips.length,total_km:0,avg_km_per_trip:null,series:[]},settlement:{final_trips:0,draft_trips:0,unsettled_trips:0,final_zero_km_trips:0,final_km:0,total_amount:0,cost_per_km:null},by_type:{},by_month:[],by_category:cats.map(x=>({category:x.category,total:Number(x.total)}))};
  const series=new Map(),months=new Map();for(const t of trips){const d=Number(t.distance),day=String(t.start_time).slice(0,10),key=group==='day'?day:day.slice(0,7);out.trips.total_km+=d;series.set(key,(series.get(key)||0)+d);if(t.status==='FINAL'){const amount=Number(t.total_amount);out.settlement.final_trips++;out.settlement.total_amount+=amount;months.set(day.slice(0,7),(months.get(day.slice(0,7))||0)+amount);if(d>0){out.settlement.final_km+=d;const x=out.by_type[t.vehicle_type]||(out.by_type[t.vehicle_type]={total:0,km:0,cost_per_km:null});x.total+=amount;x.km+=d;}else out.settlement.final_zero_km_trips++;}else if(t.status==='DRAFT')out.settlement.draft_trips++;else out.settlement.unsettled_trips++;}
  out.trips.avg_km_per_trip=trips.length?out.trips.total_km/trips.length:null;out.trips.series=[...series].map(([label,km])=>({label,km}));out.by_month=[...months].map(([month,total])=>({month,total}));const finalAmountWithPositiveKm=Object.values(out.by_type).reduce((a,b)=>a+b.total,0);out.settlement.cost_per_km=out.settlement.final_km>0?Math.round(finalAmountWithPositiveKm/out.settlement.final_km):null;
  for(const x of Object.values(out.by_type))x.cost_per_km=x.km?Math.round(x.total/x.km):null;
  ok(res,out);
}));
app.get('/api/dashboard/model',auth,asyncRoute(async(req,res)=>{
  if(req.query.scenario_id){const [r]=await pool.execute('SELECT result_json FROM scenarios WHERE scenario_id=? AND user_id=?',[positiveId(req.query.scenario_id),req.user.user_id]);if(!r.length)throw fail(404,'Không tìm thấy kịch bản');const j=typeof r[0].result_json==='string'?JSON.parse(r[0].result_json):r[0].result_json;return ok(res,modelAdapter(j));}
  const file=process.env.TCO_RESULT_FILE||path.resolve(__dirname,'../../experimental_output.json');if(!fs.existsSync(file))throw fail(404,'Chưa có kết quả mô hình TCO');const j=JSON.parse(fs.readFileSync(file,'utf8'));ok(res,modelAdapter(j));
}));
function modelAdapter(j){const b=j.base||j;const ice=b.ice,bev=b.bev;return {ice:{tco:ice.tcoNominal,tco_npv:ice.tcoNpv,tco_per_km:ice.tcoPerKm,energy_per_km:ice.energyPerKm},bev:{tco:bev.tcoNominal,tco_npv:bev.tcoNpv,tco_per_km:bev.tcoPerKm,energy_per_km:bev.energyPerKm},diff:b.diff?.tcoNominal,winner:b.diff?.winner,cumulative:(ice.yearly||[]).map((y,i)=>({year:y.year,ice:ice.upfront.total+(ice.yearly.slice(0,i+1).reduce((s,x)=>s+x.total,0))-(i===ice.yearly.length-1?ice.resale:0),bev:bev.upfront.total+(bev.yearly.slice(0,i+1).reduce((s,x)=>s+x.total,0))-(i===bev.yearly.length-1?bev.resale:0)})),break_even:{immediate:b.breakEven?.status==='IMMEDIATE',year:b.breakEven?.breakEvenYear},sensitivity:j.sensitivity||[],emissions:j.emissions||null,combined:j.combined||[],matrix27:j.matrix27||[],note:'Kết quả mô hình theo giả định mô phỏng; không phải chi phí thực tế của từng chuyến.'};}

app.get('/api/health',asyncRoute(async(req,res)=>{await pool.query('SELECT 1');ok(res,{status:'ok',database:'connected',time:new Date().toISOString()});}));
app.use((req,res)=>res.status(404).json({success:false,message:'API endpoint không tồn tại',data:null}));
app.use((err,req,res,next)=>{if(err.type==='entity.parse.failed')return res.status(400).json({success:false,message:'JSON request không hợp lệ',data:null});const status=err.status||500;const msg=status===500?'Lỗi máy chủ':err.message; if(status===500)console.error(err);res.status(status).json({success:false,message:msg,code:err.code||null});});
const port=Number(process.env.PORT||3000);
if(require.main===module) app.listen(port,()=>console.log(`Automotive API listening on :${port}`));
module.exports={app,pool,auth};
