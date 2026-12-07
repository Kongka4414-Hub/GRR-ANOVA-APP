// ==========================================
// msa-addons.js (v4) — ซ่อมกราฟ ANOVA + กราฟ Kappa 2 ตัว + ล้างตาราง + ปุ่มตีกลับ/ลบ + Export CSV
// ==========================================
(function () {
  // 1) ซ่อมกล่องกราฟ ANOVA อัตโนมัติหาก rChart / xbarChart / interChart หายไปจาก index.html
  function ensureAnovaChartsContainer() {
    const validIds = new Set(["barChart", "rChart", "xbarChart", "interChart", "kappaAgreeChart", "kappaValChart"]);
    document.querySelectorAll("#resultCard canvas").forEach(el => {
      if (!validIds.has(el.id) || (!el.closest("#anovaChartsWrap") && !el.closest("#kappaChartsWrap"))) {
        const p = el.parentElement;
        el.remove();
        if (p && p.id !== "resultCard" && p.children.length === 0) p.remove();
      }
    });
    const aWrap = document.getElementById("anovaChartsWrap");
    if (!aWrap) return;
    if (aWrap.querySelectorAll("canvas").length !== 4 || !document.getElementById("rChart") || !document.getElementById("xbarChart") || !document.getElementById("interChart")) {
      aWrap.innerHTML =
        '<canvas id="barChart" width="960" height="230"></canvas>' +
        '<div class="charts-grid">' +
          '<canvas id="rChart" width="540" height="230"></canvas>' +
          '<canvas id="xbarChart" width="540" height="230"></canvas>' +
        '</div>' +
        '<canvas id="interChart" width="960" height="230"></canvas>';
    }
  }
  

  // 2) สร้างกล่องกราฟ Kappa อัตโนมัติ
  function ensureKappaChartsContainer() {
    let wrap = document.getElementById("kappaChartsWrap");
    if (!wrap) {
      const aWrap = document.getElementById("anovaChartsWrap");
      if (!aWrap) return null;
      wrap = document.createElement("div");
      wrap.id = "kappaChartsWrap";
      wrap.className = "charts-grid";
      wrap.style.display = "none";
      wrap.innerHTML =
        '<canvas id="kappaAgreeChart" width="540" height="230"></canvas>' +
        '<canvas id="kappaValChart" width="540" height="230"></canvas>';
      aWrap.insertAdjacentElement("afterend", wrap);
    }
    return wrap;
  }

  // เรียกเตรียมกล่องกราฟทันทีที่โหลดสคริปต์
  ensureAnovaChartsContainer();
  ensureKappaChartsContainer();

  // 3) เพิ่มปุ่ม "ส่งออก CSV" ข้างปุ่มล้างตาราง
  const clearBtn = document.querySelector('button[onclick="clearCurrentTable()"]');
  if (clearBtn && !document.getElementById("btnExportCSV")) {
    const csvBtn = document.createElement("button");
    csvBtn.id = "btnExportCSV";
    csvBtn.className = "btn-secondary";
    csvBtn.textContent = "ส่งออก CSV";
    csvBtn.onclick = () => window.exportMSACSV();
    clearBtn.insertAdjacentElement("afterend", csvBtn);
  }

  // 4) วาดกราฟ Kappa 2 ตัว
  function drawKappaCharts() {
    const wrap = ensureKappaChartsContainer();
    if (!wrap) return;
    wrap.style.display = "grid";

    const { ref, data } = getKappaMatrix();
    const apps = [
      document.getElementById("appNameA")?.value.trim() || "Appraiser A",
      document.getElementById("appNameB")?.value.trim() || "Appraiser B",
      document.getElementById("appNameC")?.value.trim() || "Appraiser C"
    ];

    const withinPct = [], masterPct = [], kWithin = [], kMaster = [];
    for (let a = 0; a < APPRAISERS; a++) {
      const t1 = [], t2 = [], stdEx = [], appEx = [];
      let wMatch = 0, mMatch = 0;
      for (let p = 0; p < PARTS; p++) {
        const v1 = data[p][a][0], v2 = data[p][a][1];
        t1.push(v1); t2.push(v2);
        if (v1 === v2) wMatch++;
        if (v1 === ref[p] && v2 === ref[p]) mMatch++;
        stdEx.push(ref[p], ref[p]);
        appEx.push(v1, v2);
      }
      withinPct.push((wMatch / PARTS) * 100);
      masterPct.push((mMatch / PARTS) * 100);
      kWithin.push(Math.max(0, cohenKappa(t1, t2)));
      kMaster.push(Math.max(0, cohenKappa(stdEx, appEx)));
    }

    drawGroupedBar("kappaAgreeChart", "Assessment Agreement (%)", apps, withinPct, masterPct, 100, "%", [
      { v: 90, label: "Target 90%", color: "#22c55e" }
    ]);
    drawGroupedBar("kappaValChart", "Kappa Value Comparison", apps, kWithin, kMaster, 1.0, "", [
      { v: 0.75, label: "PASS 0.75", color: "#22c55e" },
      { v: 0.40, label: "FAIL 0.40", color: "#ef4444" }
    ]);
  }

  function drawGroupedBar(id, title, labels, s1, s2, maxV, unit, refs) {
    const c = document.getElementById(id);
    if (!c) return;
    const ctx = c.getContext("2d");
    const st = getComputedStyle(document.body);
    const txt = st.getPropertyValue("--text-strong").trim() || "#f8fafc";
    const muted = st.getPropertyValue("--text-muted").trim() || "#94a3b8";

    ctx.clearRect(0, 0, c.width, c.height);
    const pad = { t: 52, r: 74, b: 32, l: 42 };
    const w = c.width - pad.l - pad.r;
    const h = c.height - pad.t - pad.b;
    const getY = v => pad.t + h - (Math.min(maxV, Math.max(0, v)) / maxV) * h;

    ctx.fillStyle = txt; ctx.font = "bold 12px sans-serif"; ctx.fillText(title, pad.l, 16);
    ctx.fillStyle = "#38bdf8"; ctx.fillRect(pad.l, 22, 10, 8);
    ctx.fillStyle = muted; ctx.font = "10.5px sans-serif"; ctx.fillText("Within", pad.l + 14, 29);
    ctx.fillStyle = "#10b981"; ctx.fillRect(pad.l + 60, 22, 10, 8);
    ctx.fillStyle = muted; ctx.fillText("vs Master", pad.l + 74, 29);

    refs.forEach(r => {
      const y = getY(r.v);
      ctx.strokeStyle = r.color; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + w, y); ctx.stroke();
      ctx.fillStyle = r.color; ctx.font = "10px sans-serif";
      ctx.fillText(r.label, pad.l + w + 4, y + 3);
    });
    ctx.setLineDash([]);

    const groupW = w / labels.length;
    const barW = Math.min(34, groupW * 0.28);
    labels.forEach((lb, i) => {
      const cx = pad.l + groupW * i + groupW / 2;
      const y1 = getY(s1[i]), y2 = getY(s2[i]);

      ctx.fillStyle = "#38bdf8"; ctx.fillRect(cx - barW - 3, y1, barW, pad.t + h - y1);
      ctx.fillStyle = "#10b981"; ctx.fillRect(cx + 3, y2, barW, pad.t + h - y2);

      ctx.fillStyle = txt; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(unit ? s1[i].toFixed(0) + unit : s1[i].toFixed(2), cx - barW / 2 - 3, y1 - 4);
      ctx.fillText(unit ? s2[i].toFixed(0) + unit : s2[i].toFixed(2), cx + barW / 2 + 3, y2 - 4);

      ctx.fillStyle = muted; ctx.font = "11px sans-serif";
      ctx.fillText(lb.slice(0, 12), cx, c.height - 10);
      ctx.textAlign = "left";
    });
  }

  // 5) เชื่อมฟังก์ชันคำนวณ สลับแท็บ เปลี่ยนธีม และล้างตาราง
  const origCalcKappa = window.calculateKappa;
  window.calculateKappa = function () {
    origCalcKappa();
    drawKappaCharts();
  };

  const origCalcAnova = window.calculateANOVA;
  window.calculateANOVA = function () {
    const wrap = document.getElementById("kappaChartsWrap");
    if (wrap) wrap.style.display = "none";
    ensureAnovaChartsContainer();
    origCalcAnova();
  };

  const origSwitch = window.switchModule;
  window.switchModule = function (mod) {
    origSwitch(mod);
    const wrap = document.getElementById("kappaChartsWrap");
    if (wrap) wrap.style.display = "none";
  };

  const origTheme = window.toggleTheme;
  window.toggleTheme = function () {
    origTheme();
    if (activeModule === "KAPPA" && document.getElementById("resultCard").style.display !== "none") {
      drawKappaCharts();
    }
  };

  window.clearCurrentTable = function () {
    activeDraftId = null;
    lastResult = null;
    document.getElementById("resultCard").style.display = "none";
    const kWrap = document.getElementById("kappaChartsWrap");
    if (kWrap) kWrap.style.display = "none";

    if (activeModule === "ANOVA") {
      for (let p = 0; p < PARTS; p++)
        for (let a = 0; a < APPRAISERS; a++)
          for (let t = 0; t < TRIALS; t++)
            document.getElementById(`cell_${p}_${a}_${t}`).value = "";
      getAnovaMatrix();
    } else {
      for (let p = 0; p < PARTS; p++) {
        document.getElementById(`k_ref_${p}`).value = "OK";
        for (let a = 0; a < APPRAISERS; a++)
          for (let t = 0; t < K_TRIALS; t++)
            document.getElementById(`k_${p}_${a}_${t}`).value = "OK";
      }
    }
  };

  // 6) เพิ่มปุ่ม "ตีกลับ" และ "ลบ" ในตาราง Studies Log
  const origRenderHist = window.renderOnlineHistory;
  window.renderOnlineHistory = function () {
    origRenderHist();
    const canReject = hasRole("OWNER") || hasRole("ADMIN") || hasRole("CHECKER") || hasRole("APPROVER");
    const canDelete = hasRole("OWNER") || hasRole("ADMIN") || hasRole("APPROVER");

    document.querySelectorAll("#historyBody tr").forEach(tr => {
      const tds = tr.querySelectorAll("td");
      if (tds.length < 9) return;
      const viewBtn = tds[8].querySelector('button[onclick^="loadOnlineItem"]');
      const match = viewBtn && viewBtn.getAttribute("onclick").match(/'([^']+)'/);
      if (!match) return;
      const sid = match[1];
      const appStat = tds[7].textContent.trim();

      if (canReject && (appStat === "PENDING_CHECK" || appStat === "CHECKED")) {
        const rejBtn = document.createElement("button");
        rejBtn.className = "btn-secondary";
        rejBtn.style.cssText = "padding:3px 6px; font-size:11px; color:var(--warn); margin-left:3px;";
        rejBtn.textContent = "ตีกลับ";
        rejBtn.onclick = () => workflowAction("reject_log", sid, `ยืนยันตีกลับรายการ ${sid} เป็น DRAFT?`);
        tds[8].appendChild(rejBtn);
      }

      if (canDelete) {
        const delBtn = document.createElement("button");
        delBtn.className = "btn-secondary";
        delBtn.style.cssText = "padding:3px 6px; font-size:11px; color:var(--fail); margin-left:3px;";
        delBtn.textContent = "ลบ";
        delBtn.onclick = () => workflowAction("delete_log", sid, `ยืนยันลบรายการ ${sid} ออกจากระบบ?`);
        tds[8].appendChild(delBtn);
      }
    });
  };

  // 7) ส่งออก CSV (รองรับทั้ง ANOVA และ KAPPA)
  window.exportMSACSV = function () {
    if (!lastResult) return alert("กรุณากดคำนวณผล MSA ก่อนส่งออก CSV");
    const sup = document.getElementById("supplierCode").value || "-";
    const part = document.getElementById("partNo").value || "MSA";
    const lines = [
      ["Module", "Process", "Supplier", "Customer", "Model", "Part_No", "Characteristic", "Gage_ID", "Metric_1", "Metric_2", "Metric_3", "Status"],
      [activeModule, document.getElementById("processStage").value, sup, document.getElementById("customer").value, document.getElementById("modelName").value, part, document.getElementById("charName").value, document.getElementById("gageId").value, lastResult.metric1, lastResult.metric2, lastResult.metric3, lastResult.statusCode],
      []
    ];

    if (activeModule === "ANOVA") {
      lines.push(["Part", "Appraiser", "Trial", "Value"]);
      for (let p = 0; p < PARTS; p++)
        for (let a = 0; a < APPRAISERS; a++)
          for (let t = 0; t < TRIALS; t++)
            lines.push([p + 1, String.fromCharCode(65 + a), t + 1, lastResult.rawData[p][a][t]]);
    } else {
      lines.push(["Part", "Master_Ref", "AppA_T1", "AppA_T2", "AppB_T1", "AppB_T2", "AppC_T1", "AppC_T2"]);
      for (let p = 0; p < PARTS; p++) {
        const d = lastResult.rawData.data[p];
        lines.push([p + 1, lastResult.rawData.ref[p], d[0][0], d[0][1], d[1][0], d[1][1], d[2][0], d[2][1]]);
      }
    }

    const csv = "\uFEFF" + lines.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    a.download = `MSA_${activeModule}_${part}.csv`;
    a.click();
  };
})();
