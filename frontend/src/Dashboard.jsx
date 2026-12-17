// Dashboard.jsx 
// Cài đặt: npm install chart.js react-chartjs-2 xlsx jspdf
// Dùng: <Dashboard />  (token JWT lấy từ localStorage "token"; API gắn bởi dashboard-router.cjs)
// Nguồn dữ liệu (tất cả bọc {success, message, data} theo mục 3.4 tài liệu chung):
//   GET /api/dashboard/vehicles   GET /api/dashboard/summary?vehicle_id&from&to&group   GET /api/dashboard/model
// Số "thực tế" chỉ tính các chuyến đã chốt (FINAL) của Người 3. Số "mô hình" là giả định của Người 4.
// Sau khi module khác thêm/sửa/xóa: window.dispatchEvent(new Event("dashboard:refresh"))

import { useEffect, useMemo, useRef, useState } from "react";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, Tooltip, Legend,
} from "chart.js";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Tooltip, Legend);

const COLOR = { gas: "#C77D12", ev: "#0E8A8C", ink: "#16211F", mute: "#5C6B68", line: "#D8DFDD", bg: "#F2F5F4" };
const PIE = ["#0E8A8C", "#C77D12", "#3E5C76", "#8A9A5B", "#B5523B", "#7B6D8D"];
const vnd = (n) => (n == null ? "–" : Math.round(n).toLocaleString("vi-VN") + " đ");
const num = (n, d = 1) => (n == null ? "–" : Number(n).toLocaleString("vi-VN", { maximumFractionDigits: d }));
const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");

class ApiError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
async function api(path, params, signal) {
  const q = new URLSearchParams(Object.entries(params || {}).filter(([, v]) => v !== "" && v != null));
  const res = await fetch(`/api/dashboard/${path}${q.toString() ? "?" + q : ""}`, {
    signal, headers: { Authorization: "Bearer " + (localStorage.getItem("token") || "") },
  });
  if (res.status === 401) { window.location.assign("/login"); throw new ApiError(401, "Cần đăng nhập"); }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.success) throw new ApiError(res.status, json.message || "Lỗi máy chủ");
  return json.data;
}

const today = new Date();
const iso = (d) => d.toISOString().slice(0, 10);
const defaultFrom = iso(new Date(today.getFullYear(), today.getMonth() - 5, 1));

const css = `

.db{font-family:system-ui,Arial,sans-serif;color:${COLOR.ink};background:${COLOR.bg};padding:24px;min-height:100vh;box-sizing:border-box}
.db *{box-sizing:border-box}
.db h1{font-size:24px;margin:0 0 4px;font-weight:700}
.db .sub{color:${COLOR.mute};margin:0 0 20px;font-size:14px}
.db .bar{display:flex;flex-wrap:wrap;gap:12px;align-items:end;padding-bottom:16px;border-bottom:1px solid ${COLOR.line};margin-bottom:20px}
.db label{display:flex;flex-direction:column;font-size:13px;color:${COLOR.mute};gap:4px}
.db select,.db input{font:inherit;padding:8px 10px;border:1px solid ${COLOR.line};border-radius:6px;background:#fff;color:${COLOR.ink};min-width:140px}
.db button{font:inherit;padding:9px 14px;border-radius:6px;border:1px solid ${COLOR.ink};background:${COLOR.ink};color:#fff;cursor:pointer}
.db button.ghost{background:#fff;color:${COLOR.ink}}
.db button:disabled{opacity:.45;cursor:not-allowed}
.db :focus-visible{outline:3px solid ${COLOR.ev};outline-offset:2px}
.db .grow{flex:1}
.db .kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:0;margin-bottom:24px;border:1px solid ${COLOR.line};background:#fff;border-radius:8px}
.db .kpi{padding:16px 18px;border-right:1px solid ${COLOR.line}}
.db .kpi:last-child{border-right:0}
.db .kpi b{display:block;font-size:22px;margin-top:4px}
.db .kpi span{font-size:13px;color:${COLOR.mute}}
.db .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
.db .panel{background:#fff;border:1px solid ${COLOR.line};border-radius:8px;padding:16px}
.db .panel h2{font-size:15px;margin:0 0 12px;font-weight:500}
.db .panel.wide{grid-column:1/-1;border-top:4px solid ${COLOR.ev}}
.db .chart{height:260px;position:relative}
.db .state{display:flex;align-items:center;justify-content:center;height:100%;min-height:120px;color:${COLOR.mute};text-align:center;padding:12px}
.db .err{color:#9B2C1F}
.db .sk{background:linear-gradient(90deg,#E8EDEC,#F4F7F6,#E8EDEC);background-size:200% 100%;animation:sk 1.4s infinite;border-radius:6px;height:100%;min-height:120px}
.db .legend{display:flex;gap:16px;font-size:13px;margin-bottom:8px}
.db .dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}
.db .cmp{display:grid;grid-template-columns:1fr 2fr;gap:20px}
.db .table-wrap{overflow:auto}
.db table{width:100%;border-collapse:collapse;font-size:13px}
.db th,.db td{padding:9px 10px;border-bottom:1px solid ${COLOR.line};text-align:left}
.db th{background:#F2F6F8}
@keyframes sk{to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.db .sk{animation:none}}
@media (max-width:820px){.db .grid,.db .cmp{grid-template-columns:1fr}.db .kpi{border-right:0;border-bottom:1px solid ${COLOR.line}}.db{padding:14px}}
`;

function Box({ status, onRetry, emptyText, children }) {
  if (status === "loading") return <div className="sk" role="status" aria-label="Đang tải" />;
  if (status === "error")
    return (
      <div className="state err" role="alert">
        <div>Không tải được dữ liệu từ máy chủ.<br /><button className="ghost" onClick={onRetry}>Thử lại</button></div>
      </div>
    );
  if (status === "empty") return <div className="state">{emptyText || "Chưa có dữ liệu trong kỳ này. Hãy nhập hành trình hoặc chi phí."}</div>;
  return children;
}

export default function Dashboard() {
  const [vehicles, setVehicles] = useState([]);
  const [f, setF] = useState({ vehicle: "", from: defaultFrom, to: iso(today), group: "month" });
  const [data, setData] = useState({ status: "loading" });
  const [model, setModel] = useState({ status: "loading" });
  const [tick, setTick] = useState(0);
  const refs = { cost: useRef(), cat: useRef(), km: useRef(), cmp: useRef(), sensitivity: useRef(), emissions: useRef(), model: useRef() };

  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener("dashboard:refresh", h);
    return () => window.removeEventListener("dashboard:refresh", h);
  }, []);

  useEffect(() => {
    const c = new AbortController();
    api("vehicles", null, c.signal).then(setVehicles).catch(() => {});
    return () => c.abort();
  }, [tick]);

  useEffect(() => {
    if (f.from > f.to) return;
    const c = new AbortController();
    setData({ status: "loading" });
    api("summary", { vehicle_id: f.vehicle, from: f.from, to: f.to, group: f.group }, c.signal)
      .then((s) => setData({ status: s.trips.total_trips === 0 ? "empty" : "ok", s }))
      .catch((e) => e.name !== "AbortError" && setData({ status: "error", msg: e.message }));
    return () => c.abort();
  }, [f, tick]);

  useEffect(() => { // mô hình không phụ thuộc bộ lọc: chỉ tải lại khi có tín hiệu làm mới
    const c = new AbortController();
    setModel({ status: "loading" });
    api("model", null, c.signal)
      .then((m) => setModel({ status: "ok", m }))
      .catch((e) => e.name !== "AbortError" && setModel({ status: e.status === 404 ? "empty" : "error", msg: e.message }));
    return () => c.abort();
  }, [tick]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const retry = () => setTick((t) => t + 1);
  const ok = data.status === "ok";
  const s = data.s;
  const invalidRange = f.from > f.to;

  const kpis = useMemo(() => {
    if (!ok) return [];
    return [
      ["Tổng km", num(s.trips.total_km, 2) + " km"],
      ["Tổng chi phí (đã chốt)", vnd(s.settlement.total_amount)],
      ["Chi phí/km (đã chốt)", s.settlement.cost_per_km != null ? vnd(s.settlement.cost_per_km) + "/km" : "–"],
      ["Chuyến đã chốt", `${s.settlement.final_trips}/${s.trips.total_trips}`],
      ["TCO xe điện (mô hình)", model.status === "ok" ? vnd(model.m.bev.tco) : "–"],
    ];
  }, [ok, s, model]);

  const vName = vehicles.find((v) => String(v.vehicle_id) === f.vehicle)?.name || "Tất cả xe";
  const filterNote = `Xe: ${vName} | Từ ${f.from} đến ${f.to} | Xuất lúc ${new Date().toLocaleString("vi-VN")}`;
  const exportXlsx = () => {
    const wb = XLSX.utils.book_new();
    const add = (n, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), n);
    add("KPI", [[filterNote], ["Chỉ số", "Giá trị"], ...kpis]);
    add("Chi phí theo tháng", [["Tháng", "Chi phí (đồng)"], ...s.by_month.map((m) => [m.month, m.total])]);
    add("Cơ cấu chi phí", [["Nhóm", "Chi phí (đồng)"], ...s.by_category.map((c) => [c.category, c.total])]);
    add("Km theo thời gian", [["Kỳ", "Km"], ...s.trips.series.map((x) => [x.label, x.km])]);
    add("Chi phí-km theo loại xe", [["Loại xe", "Tổng chi (đồng)", "Km", "đồng/km"], ...Object.entries(s.by_type).map(([t, b]) => [t, b.total, b.km, b.cost_per_km])]);
    if (model.status === "ok") {
      add("TCO mo hinh (gia dinh)", [["Năm", "TCO tích lũy xe xăng", "TCO tích lũy xe điện"], ...model.m.cumulative.map((p) => [p.year, p.ice, p.bev]), [], ["Hòa vốn", hbe(model.m)]]);
      if (model.m.sensitivity?.length) add("Do nhay", [["Tham số", "Swing (VNĐ)"], ...model.m.sensitivity.map((x) => [x.label, x.swing])]);
      if (model.m.emissions) add("CO2", [["Chỉ tiêu", "ICE", "BEV"], ["TTW kg/năm", model.m.emissions.ice.annualCo2Kg, model.m.emissions.bev.annualCo2Kg], ["Điện lưới gián tiếp kg/năm", null, model.m.emissions.bev.gridCo2Kg]]);
      if (model.m.combined?.length) add("Kich ban tong hop", [["Kịch bản","TCO ICE","TCO BEV","Delta BEV-ICE","Winner"], ...model.m.combined.map((x)=>[x.name,x.tcoIce,x.tcoBev,x.tcoNominal,x.winner])]);
      if (model.m.matrix27?.length) add("Ma tran 27", [["Hệ số giá xăng","Hệ số giá điện","Km/năm","TCO ICE","TCO BEV","Delta","Winner"], ...model.m.matrix27.map((x)=>[x.fuelFactor,x.electricityFactor,x.kmPerYear,x.tcoIce,x.tcoBev,x.delta,x.winner])]);
    }
    XLSX.writeFile(wb, `bao-cao-dashboard-${f.from}_${f.to}.xlsx`);
  };
  const downloadFile = (filename, mime, content) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  };
  const exportJson = () => {
    const payload = { exportedAt: new Date().toISOString(), filters: f, actual: s, model: model.status === "ok" ? model.m : null };
    downloadFile(`dashboard-${f.from}_${f.to}.json`, "application/json;charset=utf-8", JSON.stringify(payload, null, 2));
  };
  const exportCsv = () => {
    const rows = [["Nhóm","Chỉ tiêu","Giá trị","Đơn vị"],
      ["Bộ lọc","Phương tiện",vName,""] , ["Bộ lọc","Từ ngày",f.from,""] , ["Bộ lọc","Đến ngày",f.to,""] ,
      ["Thực tế","Tổng km",s.trips.total_km,"km"], ["Thực tế","Tổng chi FINAL",s.settlement.total_amount,"VNĐ"],
      ["Thực tế","Chi phí/km FINAL",s.settlement.cost_per_km,"VNĐ/km"]];
    s.by_month.forEach(x=>rows.push(["Thực tế theo tháng",x.month,x.total,"VNĐ"]));
    s.by_category.forEach(x=>rows.push(["Cơ cấu chi phí",x.category,x.total,"VNĐ"]));
    Object.entries(s.by_type).forEach(([k,x])=>rows.push(["Chi phí/km theo xe",k,x.cost_per_km,"VNĐ/km"]));
    if(model.status==="ok"){
      rows.push(["Mô hình","TCO ICE",model.m.ice.tco,"VNĐ"],["Mô hình","TCO BEV",model.m.bev.tco,"VNĐ"]);
      (model.m.sensitivity||[]).forEach(x=>rows.push(["Độ nhạy",x.label,x.swing,"VNĐ Swing"]));
      if(model.m.emissions){rows.push(["CO2 TTW","ICE",model.m.emissions.ice.annualCo2Kg,"kg/năm"],["CO2 TTW","BEV",model.m.emissions.bev.annualCo2Kg,"kg/năm"],["CO2 điện lưới gián tiếp","BEV",model.m.emissions.bev.gridCo2Kg,"kg/năm"]);}
    }
    const csv=rows.map(row=>row.map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(",")).join("\r\n");
    downloadFile(`dashboard-${f.from}_${f.to}.csv`, "text/csv;charset=utf-8", "\uFEFF"+csv);
  };
  const exportPdf = async () => {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const fontResponse = await fetch("/fonts/DejaVuSans.ttf");
    if (!fontResponse.ok) throw new Error("Không tải được font tiếng Việt cho PDF");
    const bytes = new Uint8Array(await fontResponse.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    doc.addFileToVFS("DejaVuSans.ttf", btoa(binary));
    doc.addFont("DejaVuSans.ttf", "DejaVuSans", "normal");
    doc.setFont("DejaVuSans", "normal");
    let y = 40;
    doc.setFontSize(14); doc.text("Báo cáo Dashboard", 40, y); y += 22;
    doc.setFontSize(8); doc.text(filterNote, 40, y); y += 22;
    doc.setFontSize(10);
    kpis.forEach(([k, v]) => { doc.text(`${k}: ${v}`, 40, y); y += 16; });
    y += 8;
    const charts = [refs.cost, refs.cat, refs.km, refs.cmp];
    charts.forEach((r, i) => {
      const img = r.current?.toBase64Image?.();
      if (img) doc.addImage(img, "PNG", 40 + (i % 2) * 260, y + Math.floor(i / 2) * 190, 245, 175);
    });
    doc.save(`bao-cao-dashboard-${f.from}_${f.to}.pdf`);
  };
  const hbe = (m) => (m.break_even.immediate ? "Xe điện rẻ hơn ngay khi mua" : m.break_even.year != null ? `Năm thứ ${m.break_even.year}` : "Không hòa vốn trong thời gian xét");

  const money = { ticks: { callback: (v) => (v >= 1e6 ? v / 1e6 + " tr" : v) } };
  const axis = (t) => ({ title: { display: true, text: t } });
  const bt = ok ? s.by_type : {};
  const st = ok ? s.settlement : {};

  return (
    <div className="db">
      <style>{css}</style>
      <h1>Tổng quan xe của bạn</h1>
      <p className="sub">Số thực tế lấy từ các chuyến đã chốt quyết toán. Phần mô hình dùng giả định của nhóm.</p>

      <div className="bar" role="group" aria-label="Bộ lọc">
        <label>Xe
          <select value={f.vehicle} onChange={set("vehicle")}>
            <option value="">Tất cả xe</option>
            {vehicles.map((v) => <option key={v.vehicle_id} value={v.vehicle_id}>{v.name || `Xe #${v.vehicle_id}`}</option>)}
          </select>
        </label>
        <label>Từ ngày<input type="date" value={f.from} max={f.to} onChange={set("from")} /></label>
        <label>Đến ngày<input type="date" value={f.to} min={f.from} onChange={set("to")} /></label>
        <label>Nhóm km theo
          <select value={f.group} onChange={set("group")}><option value="month">Tháng</option><option value="day">Ngày</option></select>
        </label>
        <span className="grow" />
        <button className="ghost" onClick={exportXlsx} disabled={!ok}>Xuất Excel</button>
        <button className="ghost" onClick={exportCsv} disabled={!ok}>Xuất CSV</button>
        <button className="ghost" onClick={exportJson} disabled={!ok}>Xuất JSON</button>
        <button onClick={exportPdf} disabled={!ok}>Xuất PDF</button>
      </div>
      {invalidRange && <p className="err" role="alert">Ngày bắt đầu phải trước ngày kết thúc.</p>}
      {ok && (st.draft_trips > 0 || st.unsettled_trips > 0 || st.final_zero_km_trips > 0) && (
        <p className="sub" role="note">
          Chưa tính vào chi phí: {st.draft_trips} chuyến đang nháp, {st.unsettled_trips} chuyến chưa có khoản chi
          {st.final_zero_km_trips > 0 && `; ${st.final_zero_km_trips} chuyến đã chốt thiếu quãng đường nên không vào chi phí/km`}.
        </p>)}
      {data.status === "error" && <p className="err" role="alert">{data.msg}</p>}

      <div className="kpis" aria-live="polite">
        {ok ? kpis.map(([k, v]) => <div className="kpi" key={k}><span>{k}</span><b>{v}</b></div>)
          : ["Tổng km", "Tổng chi phí (đã chốt)", "Chi phí/km (đã chốt)", "Chuyến đã chốt", "TCO xe điện (mô hình)"].map((k) => (
            <div className="kpi" key={k}><span>{k}</span><b>–</b></div>))}
      </div>

      <div className="grid">
        <section className="panel"><h2>Chi phí theo tháng (chuyến đã chốt)</h2><div className="chart">
          <Box status={data.status} onRetry={retry}>{ok && (
            <Bar ref={refs.cost} data={{ labels: s.by_month.map((m) => m.month),
              datasets: [{ label: "Chi phí (đồng)", data: s.by_month.map((m) => m.total), backgroundColor: COLOR.ev }] }}
              options={{ maintainAspectRatio: false, scales: { y: { ...money, ...axis("đồng") }, x: axis("Tháng") }, plugins: { legend: { display: false } } }} />)}
          </Box></div></section>

        <section className="panel"><h2>Cơ cấu chi phí</h2><div className="chart">
          <Box status={data.status} onRetry={retry}>{ok && (
            <Doughnut ref={refs.cat} data={{ labels: s.by_category.map((c) => c.category),
              datasets: [{ data: s.by_category.map((c) => c.total), backgroundColor: PIE }] }}
              options={{ maintainAspectRatio: false, plugins: { legend: { position: "right" },
                tooltip: { callbacks: { label: (c) => `${c.label}: ${vnd(c.parsed)}` } } } }} />)}
          </Box></div></section>

        <section className="panel"><h2>Quãng đường theo thời gian (mọi chuyến)</h2><div className="chart">
          <Box status={data.status} onRetry={retry}>{ok && (
            <Line ref={refs.km} data={{ labels: s.trips.series.map((x) => x.label),
              datasets: [{ label: "Km", data: s.trips.series.map((x) => x.km), borderColor: COLOR.ink, backgroundColor: COLOR.ink, tension: 0.25 }] }}
              options={{ maintainAspectRatio: false, scales: { y: axis("km"), x: axis(f.group === "day" ? "Ngày" : "Tháng") }, plugins: { legend: { display: false } } }} />)}
          </Box></div></section>

        <section className="panel"><h2>Chi phí/km thực tế theo loại xe</h2><div className="chart">
          <Box status={data.status} onRetry={retry} emptyText="Chưa có chuyến đã chốt có quãng đường để tính chi phí/km.">
            {ok && Object.keys(bt).length > 0 ? (
              <Bar ref={refs.cmp} data={{ labels: Object.keys(bt), datasets: [{ label: "đồng/km", data: Object.values(bt).map((b) => b.cost_per_km),
                backgroundColor: Object.keys(bt).map((t) => (t === "Điện" ? COLOR.ev : COLOR.gas)) }] }}
                options={{ maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: axis("đồng/km") } }} />
            ) : ok ? <div className="state">Chưa có chuyến đã chốt có quãng đường để tính chi phí/km.</div> : null}
          </Box></div></section>

        <section className="panel wide"><h2>Mô hình chi phí sở hữu xe xăng và xe điện (giả định của nhóm)</h2>
          <Box status={model.status} onRetry={retry} emptyText="Chưa có kết quả mô hình. Người 4 chạy run-scenarios.mjs để tạo ket-qua-mo-hinh.json.">
            {model.status === "ok" && (
              <div className="cmp">
                <div>
                  <p><b>TCO xe xăng:</b> {vnd(model.m.ice.tco)}</p>
                  <p><b>TCO xe điện:</b> {vnd(model.m.bev.tco)}</p>
                  <p><b>Chênh lệch BEV − ICE:</b> {vnd(model.m.diff)} ({model.m.winner === "BEV" ? "xe điện rẻ hơn" : model.m.winner === "ICE" ? "xe xăng rẻ hơn" : "bằng nhau"})</p>
                  <p><b>Hòa vốn:</b> {hbe(model.m)}</p>
                  <p className="sub">{model.m.note} Kết luận chỉ đúng với giả định đã nêu (giá xe, giá năng lượng, giá trị bán lại, km/năm); đổi giả định có thể đảo chiều kết quả.</p>
                </div>
                <div className="chart">
                  <div className="legend"><span><i className="dot" style={{ background: COLOR.gas }} />Xe xăng</span><span><i className="dot" style={{ background: COLOR.ev }} />Xe điện</span></div>
                  <Line ref={refs.model} data={{ labels: model.m.cumulative.map((p) => "Năm " + p.year), datasets: [
                    { label: "Xe xăng", data: model.m.cumulative.map((p) => p.ice), borderColor: COLOR.gas, backgroundColor: COLOR.gas },
                    { label: "Xe điện", data: model.m.cumulative.map((p) => p.bev), borderColor: COLOR.ev, backgroundColor: COLOR.ev }] }}
                    options={{ maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ...money, ...axis("đồng (tích lũy)") } } }} />
                </div>
              </div>)}
          </Box></section>

        <section className="panel"><h2>Độ nhạy TCO – Swing (giả định mô phỏng)</h2><div className="chart">
          <Box status={model.status} onRetry={retry} emptyText="Chưa có dữ liệu độ nhạy cho kịch bản này.">
            {model.status === "ok" && model.m.sensitivity?.length ? <Bar ref={refs.sensitivity}
              data={{labels:model.m.sensitivity.map(x=>x.label),datasets:[{label:"Swing (VNĐ)",data:model.m.sensitivity.map(x=>x.swing),backgroundColor:COLOR.ev}]}}
              options={{indexAxis:"y",maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{...money,...axis("VNĐ")}}}}/> : <div className="state">Không có dữ liệu độ nhạy cho kịch bản đã chọn.</div>}
          </Box></div></section>

        <section className="panel"><h2>Phát thải CO₂ – phân biệt TTW và điện lưới</h2><div className="chart">
          <Box status={model.status} onRetry={retry} emptyText="Chưa có kết quả phát thải.">
            {model.status === "ok" && model.m.emissions ? <Bar ref={refs.emissions}
              data={{labels:["ICE – TTW","BEV – TTW","BEV – điện lưới gián tiếp"],datasets:[{label:"kg CO₂/năm",data:[model.m.emissions.ice.annualCo2Kg,model.m.emissions.bev.annualCo2Kg,model.m.emissions.bev.gridCo2Kg],backgroundColor:[COLOR.gas,COLOR.ev,"#718096"]}]}}
              options={{maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{y:axis("kg CO₂/năm")}}}/>:<div className="state">Chưa có dữ liệu phát thải.</div>}
          </Box></div><p className="sub">TTW chỉ tính phát thải trực tiếp khi xe vận hành. Điện lưới là ước tính gián tiếp theo hệ số giả định, không phải kết quả WTW.</p></section>

        {model.status === "ok" && model.m.combined?.length>0 && <section className="panel wide"><h2>Kịch bản tổng hợp – kết quả phụ thuộc giả định</h2><div className="table-wrap"><table><thead><tr><th>Kịch bản</th><th>TCO ICE</th><th>TCO BEV</th><th>Δ BEV − ICE</th><th>Phương án thấp chi phí</th></tr></thead><tbody>{model.m.combined.map(x=><tr key={x.name}><td>{x.name}</td><td>{vnd(x.tcoIce)}</td><td>{vnd(x.tcoBev)}</td><td>{vnd(x.tcoNominal)}</td><td>{x.winner==='BEV'?'Xe điện':x.winner==='ICE'?'Xe xăng':'Bằng nhau'}</td></tr>)}</tbody></table></div></section>}
      </div>
    </div>
  );
}
