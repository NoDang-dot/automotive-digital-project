import React,{useEffect,useState} from 'react'
const empty={expense_type:'Xăng',amount:'',description:''}
const money=n=>Number(n).toLocaleString('vi-VN')+' đ'
export default function Expenses(props){
 return <Panel key={props.tripId+'-'+props.token} {...props}/>
}
function Panel({tripId,token}){
 const [data,set]=useState(null),[form,change]=useState(empty),[busy,wait]=useState(false),[error,fail]=useState(''),[filter,select]=useState('')
 async function send(path='expenses',method='GET',body){
  wait(true);fail('')
  try{
   const response=await fetch('/api/trips/'+tripId+'/'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})
   const json=await response.json()
   if(!response.ok||!json.success) throw Error(json.message||'Không thể xử lý')
   set(json.data);change(empty);select('')
  }catch(e){fail(e.message)}finally{wait(false)}
 }
 useEffect(()=>{send()},[])
 const locked=data?.settlement?.status==='FINAL'
 const rows=data?.rows.filter(r=>!filter||r.expense_type===filter)
 return <section style={{maxWidth:760,margin:'auto',fontFamily:'Arial',lineHeight:1.8}}>
 <h2>Chi phí hành trình #{tripId}</h2>
 {error&&<p role="alert">{error} <button onClick={()=>send()}>Tải lại</button></p>}
 {busy&&<p>Đang xử lý…</p>}
 {data&&<fieldset disabled={busy} style={{border:'1px solid #cbd5e1',padding:20}}>
 <legend>{locked?'Đã chốt':'Bản nháp'} · {data.vehicle_type} · {data.distance} km</legend>
 {!locked&&<form onSubmit={e=>{
 e.preventDefault()
 const {expense_id,expense_type,amount,description}=form
 send(expense_id?'expenses/'+expense_id:'expenses',expense_id?'PUT':'POST',{expense_type,amount,description})
 }}>
 <label>Loại <select value={form.expense_type} onChange={e=>change({...form,expense_type:e.target.value})}>
 {['Xăng','Sạc điện','Cầu đường','Gửi xe','Bảo dưỡng','Khác'].map(t=><option key={t}>{t}</option>)}</select></label>{' '}
 <label>Số tiền (đ) <input type="number" min="1" max="9999999999" required value={form.amount} onChange={e=>change({...form,amount:e.target.value})}/></label><br/>
 <label>Ghi chú <input maxLength={500} value={form.description||''} onChange={e=>change({...form,description:e.target.value})}/></label>{' '}
 <button>{form.expense_id?'Lưu sửa đổi':'Thêm khoản chi'}</button>
 {form.expense_id&&<button type="button" onClick={()=>change(empty)}>Hủy</button>}
 </form>}
 <hr/>
 <label>Lọc theo loại <select value={filter} onChange={e=>select(e.target.value)}><option value="">Tất cả</option>
 {Object.keys(data.groups).map(t=><option key={t}>{t}</option>)}</select></label>
 {filter&&' '+money(data.groups[filter])}
 {rows.map(r=><div key={r.expense_id} style={{overflowWrap:'anywhere'}}>{r.expense_type} · {money(r.amount)} · {r.description} {!locked&&<>
 <button onClick={()=>change({...r,amount:Number(r.amount)})}>Sửa</button>
 <button onClick={()=>window.confirm('Xóa khoản này?')&&send('expenses/'+r.expense_id,'DELETE')}>Xóa</button></>}</div>)}
 <h3>Tổng toàn chuyến {money(data.total_amount)}</h3>
 <p>{data.cost_per_km===null?'Chưa tính được chi phí/km':money(data.cost_per_km)+'/km'}</p>
 <button disabled={!locked&&(!data.rows.length||!!form.expense_id)} onClick={()=>window.confirm(locked?'Mở lại để sửa?':'Chốt toàn bộ '+money(data.total_amount)+'?')&&send('settlement/'+(locked?'reopen':'finalize'),'POST')}>{locked?'Mở lại':'Chốt quyết toán'}</button>
 </fieldset>}</section>
}
