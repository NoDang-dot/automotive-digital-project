import 'dotenv/config';
import mysql from 'mysql2/promise';
import bcrypt from 'bcrypt';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const env=(k,d)=>process.env[k]??d;
const pool=mysql.createPool({host:env('DB_HOST','127.0.0.1'),port:Number(env('DB_PORT','3306')),user:env('DB_USER','root'),password:env('DB_PASSWORD',''),database:env('DB_NAME','automotive_db'),timezone:'+07:00',decimalNumbers:true});
const conn=await pool.getConnection();
try{
 await conn.beginTransaction();
 const [exists]=await conn.query('SELECT COUNT(*) AS n FROM users WHERE email IN (?,?)',['demo@automotive.local','demo2@automotive.local']);
 if(Number(exists[0].n)>0) throw new Error('Tài khoản demo đã tồn tại. Không chạy seed lặp để tránh nhân đôi dữ liệu.');
 const hash=await bcrypt.hash('Demo12345!',12);
 const [u1]=await conn.execute('INSERT INTO users(full_name,email,password) VALUES(?,?,?)',['Người dùng Demo','demo@automotive.local',hash]);
 const [u2]=await conn.execute('INSERT INTO users(full_name,email,password) VALUES(?,?,?)',['Tài khoản kiểm thử','demo2@automotive.local',hash]);
 const uid=u1.insertId, uid2=u2.insertId;
 const vehicleIds=[];
 for(const [owner,name,type,plate,brand,model,price,fuel,electric,battery] of [
  [uid,'Hyundai Accent 1.5 AT','Xăng','51A-DEMO1','Hyundai','Accent 1.5 AT',489000000,5.8,null,null],
  [uid,'VinFast VF 5 Plus','Điện','51A-DEMO2','VinFast','VF 5 Plus',529000000,null,11.42,37.23],
  [uid2,'Xe kiểm thử riêng','Xăng','51A-DEMO3','Demo','Private',300000000,7.1,null,null]
 ]){const [r]=await conn.execute('INSERT INTO vehicles(user_id,vehicle_name,vehicle_type,license_plate,brand,model,purchase_price,fuel_consumption,electric_consumption,battery_capacity,odometer) VALUES(?,?,?,?,?,?,?,?,?,?,?)',[owner,name,type,plate,brand,model,price,fuel,electric,battery,12000]);vehicleIds.push(r.insertId);}
 for(let i=0;i<20;i++){
  const owner=uid, vehicle=vehicleIds[i%2], isEv=i%2===1;
  const month=(i%10)+1, day=(i%25)+1, start=`2026-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')} 08:00:00`, end=`2026-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')} 09:00:00`;
  const km=i===11?0:30+(i*7)%180;
  const [tr]=await conn.execute('INSERT INTO trips(vehicle_id,user_id,start_location,end_location,start_time,end_time,distance,note) VALUES(?,?,?,?,?,?,?,?)',[vehicle,owner,'Nhà','Nơi làm việc',start,end,km,'Dữ liệu mô phỏng phục vụ demo']);
  const energyType=isEv?'Sạc điện':'Xăng';
  const costs=[isEv?25000:70000, i%3===0?15000:10000];
  await conn.execute('INSERT INTO expenses(trip_id,user_id,expense_type,amount,description) VALUES(?,?,?,?,?)',[tr.insertId,owner,energyType,costs[0],'Năng lượng – dữ liệu mô phỏng']);
  const other=['Cầu đường','Gửi xe','Bảo dưỡng','Khác'][i%4];
  await conn.execute('INSERT INTO expenses(trip_id,user_id,expense_type,amount,description) VALUES(?,?,?,?,?)',[tr.insertId,owner,other,costs[1],'Khoản chi demo']);
  if(i<12){const total=costs[0]+costs[1];const [s]=await conn.execute("INSERT INTO settlements(user_id,trip_id,total_amount,status,finalized_at) VALUES(?,?,?,'FINAL',CURRENT_TIMESTAMP)",[owner,tr.insertId,total]);await conn.execute("INSERT INTO settlement_history(settlement_id,user_id,action,old_status,new_status,total_amount) VALUES(?,?,'FINALIZE','DRAFT','FINAL',?)",[s.insertId,owner,total]);}
  else if(i<16){await conn.execute("INSERT INTO settlements(user_id,trip_id,total_amount,status) VALUES(?,?,?,'DRAFT')",[owner,tr.insertId,costs[0]+costs[1]]);}
 }
 await conn.commit();
 console.log(JSON.stringify({status:'seeded',demo:{email:'demo@automotive.local',password:'Demo12345!'},secondary:{email:'demo2@automotive.local',password:'Demo12345!'},vehicles:3,trips:20,expenses:40,finalTrips:12,draftTrips:4,unsettledTrips:4,includesZeroKmFinal:true},null,2));
}catch(e){await conn.rollback();console.error(e);process.exitCode=1;}finally{conn.release();await pool.end();}
