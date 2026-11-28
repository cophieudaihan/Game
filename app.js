
"use strict";

/* =====================================================
   REAL ECONOMY - MVP 0.1
   Simulation only - No real money
   Manual NPC Capital Management
===================================================== */

const STORAGE_KEY = "real_economy_mvp_01";

const GAME = {
    version: 1,
    exchangeRate: 1000
};

let state = null;
let toastTimer = null;

/* =====================================================
   UTILITIES
===================================================== */

function uid(prefix = "TX") {
    return prefix + "-" +
        Date.now().toString(36).toUpperCase() +
        "-" + Math.random().toString(36).slice(2, 8).toUpperCase();
}

function number(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}

function money(value) {
    return Math.round(number(value));
}

function formatMoney(value) {
    return new Intl.NumberFormat("vi-VN", {
        maximumFractionDigits: 0
    }).format(money(value));
}

function formatDate(value) {
    return new Date(value).toLocaleString("vi-VN");
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function toast(message) {
    const el = document.getElementById("toast");
    if (!el) return;

    el.textContent = message;
    el.style.display = "block";

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        el.style.display = "none";
    }, 3000);
}

function saveState() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(state)
        );
        return true;
    } catch (error) {
        console.error(error);
        toast("Không thể lưu dữ liệu. Hãy xuất bản sao lưu.");
        return false;
    }
}

/* =====================================================
   INITIAL DATA
===================================================== */

function createInitialState() {
    const initial = {
        version: GAME.version,

        treasury: {
            initialFund: 10000000000,
            available: 3500000000,
            totalNpcCapital: 6500000000,
            profitReceived: 0
        },

        settings: {
            publisherSplit: 50,
            npcSplit: 50,
            taxRate: 10,
            operatingReserveRate: 10,
            simulationDay: 1,
            simulationDate: new Date().toISOString()
        },

        npcs: [
            {
                id: "NPC-001",
                name: "Nhà máy A",
                industry: "Sản xuất",
                status: "active",
                cash: 2000000000,
                capital: 2000000000,
                reserveRate: 10,
                dailyRevenue: 50000000,
                costRate: 65,
                expenseRate: 15,
                taxRate: 10,
                payable: 0,
                undistributedProfit: 0,
                totalRevenue: 0,
                totalExpense: 0,
                totalProfit: 0,
                totalLoss: 0,
                createdAt: new Date().toISOString()
            },
            {
                id: "NPC-002",
                name: "Thương mại B",
                industry: "Thương mại",
                status: "active",
                cash: 2000000000,
                capital: 2000000000,
                reserveRate: 10,
                dailyRevenue: 40000000,
                costRate: 70,
                expenseRate: 15,
                taxRate: 10,
                payable: 0,
                undistributedProfit: 0,
                totalRevenue: 0,
                totalExpense: 0,
                totalProfit: 0,
                totalLoss: 0,
                createdAt: new Date().toISOString()
            },
            {
                id: "NPC-003",
                name: "Logistics C",
                industry: "Vận tải",
                status: "active",
                cash: 1000000000,
                capital: 1000000000,
                reserveRate: 10,
                dailyRevenue: 25000000,
                costRate: 60,
                expenseRate: 20,
                taxRate: 10,
                payable: 0,
                undistributedProfit: 0,
                totalRevenue: 0,
                totalExpense: 0,
                totalProfit: 0,
                totalLoss: 0,
                createdAt: new Date().toISOString()
            },
            {
                id: "NPC-004",
                name: "Nông nghiệp D",
                industry: "Nông nghiệp",
                status: "active",
                cash: 1500000000,
                capital: 1500000000,
                reserveRate: 10,
                dailyRevenue: 30000000,
                costRate: 65,
                expenseRate: 15,
                taxRate: 10,
                payable: 0,
                undistributedProfit: 0,
                totalRevenue: 0,
                totalExpense: 0,
                totalProfit: 0,
                totalLoss: 0,
                createdAt: new Date().toISOString()
            }
        ],

        ledger: []
    };

    initial.ledger.push({
        id: uid("OPEN"),
        type: "SYSTEM_OPENING",
        description: "Khởi tạo nền kinh tế mô phỏng",
        amount: 10000000000,
        timestamp: new Date().toISOString(),
        status: "completed"
    });

    return initial;
}

function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);

        if (!raw) {
            state = createInitialState();
            saveState();
            return;
        }

        const parsed = JSON.parse(raw);

        if (
            !parsed ||
            parsed.version !== GAME.version ||
            !parsed.treasury ||
            !Array.isArray(parsed.npcs) ||
            !Array.isArray(parsed.ledger) ||
            !parsed.settings
        ) {
            throw new Error("Dữ liệu không hợp lệ");
        }

        state = parsed;

    } catch (error) {
        console.error("Load error:", error);
        state = createInitialState();
        saveState();
        toast("Dữ liệu cũ không hợp lệ. Đã tạo dữ liệu mới.");
    }
}

/* =====================================================
   DATA VALIDATION
===================================================== */

function getNPC(id) {
    return state.npcs.find(npc => npc.id === id);
}

function validAmount(value) {
    const amount = Number(value);

    return (
        Number.isSafeInteger(amount) &&
        amount > 0
    );
}

function getNPCFreeCash(npc) {
    const reserve = Math.ceil(
        npc.cash * npc.reserveRate / 100
    );

    return Math.max(
        0,
        npc.cash - reserve - npc.payable
    );
}

function getTreasuryTotal() {
    return (
        state.treasury.available +
        state.treasury.totalNpcCapital
    );
}

function checkState() {
    const values = [
        state.treasury.available,
        state.treasury.totalNpcCapital
    ];

    if (values.some(v => !Number.isSafeInteger(v) || v < 0)) {
        throw new Error("Số dư quỹ không hợp lệ");
    }

    for (const npc of state.npcs) {
        if (
            !Number.isSafeInteger(npc.cash) ||
            !Number.isSafeInteger(npc.capital) ||
            npc.cash < 0 ||
            npc.capital < 0
        ) {
            throw new Error("Số dư NPC không hợp lệ");
        }

        if (npc.reserveRate < 0 || npc.reserveRate > 100) {
            throw new Error("Tỷ lệ dự trữ NPC không hợp lệ");
        }
    }
}

/* =====================================================
   LEDGER
===================================================== */

function recordLedger(type, description, amount, details = {}) {
    state.ledger.unshift({
        id: uid("TX"),
        type,
        description,
        amount: money(amount),
        details,
        timestamp: new Date().toISOString(),
        status: "completed"
    });
}

function commitTransaction(type, description, amount, action) {
    const backup = JSON.stringify(state);

    try {
        action();

        checkState();

        recordLedger(type, description, amount);

        saveState();
        renderAll();

        toast("Giao dịch đã hoàn tất.");

    } catch (error) {
        state = JSON.parse(backup);
        console.error(error);
        toast("Giao dịch bị từ chối: " + error.message);
    }
}

/* =====================================================
   NPC CREATION
===================================================== */

function createNPC() {
    const name = document.getElementById("npcName").value.trim();
    const industry = document.getElementById("npcIndustry").value;
    const capital = Number(document.getElementById("npcCapital").value);
    const revenue = Number(document.getElementById("npcRevenue").value);

    if (!name) {
        toast("Hãy nhập tên doanh nghiệp.");
        return;
    }

    if (!validAmount(capital)) {
        toast("Vốn khởi tạo phải là số nguyên dương.");
        return;
    }

    if (!Number.isSafeInteger(revenue) || revenue < 0) {
        toast("Doanh thu dự kiến không hợp lệ.");
        return;
    }

    if (capital > state.treasury.available) {
        toast("Quỹ phát hành không đủ vốn.");
        return;
    }

    const id = uid("NPC");

    commitTransaction(
        "NPC_CREATE",
        "Tạo NPC: " + name,
        capital,
        () => {
            state.treasury.available -= capital;
            state.treasury.totalNpcCapital += capital;

            state.npcs.push({
                id,
                name,
                industry,
                status: "active",
                cash: capital,
                capital,
                reserveRate: 10,
                dailyRevenue: revenue,
                costRate: 65,
                expenseRate: 15,
                taxRate: state.settings.taxRate,
                payable: 0,
                undistributedProfit: 0,
                totalRevenue: 0,
                totalExpense: 0,
                totalProfit: 0,
                totalLoss: 0,
                createdAt: new Date().toISOString()
            });
        }
    );
}

/* =====================================================
   MANUAL CAPITAL MANAGEMENT
===================================================== */

function injectCapital() {
    const id = document.getElementById("capitalNPC").value;
    const amount = Number(document.getElementById("capitalAmount").value);

    const npc = getNPC(id);

    if (!npc) {
        toast("Không tìm thấy NPC.");
        return;
    }

    if (!validAmount(amount)) {
        toast("Số tiền không hợp lệ.");
        return;
    }

    if (amount > state.treasury.available) {
        toast("Quỹ phát hành không đủ vốn.");
        return;
    }

    commitTransaction(
        "NPC_CAPITAL_INJECTION",
        "Bổ sung vốn cho " + npc.name,
        amount,
        () => {
            state.treasury.available -= amount;
            state.treasury.totalNpcCapital += amount;

            npc.cash += amount;
            npc.capital += amount;
        }
    );
}

function returnCapital() {
    const id = document.getElementById("returnNPC").value;
    const amount = Number(document.getElementById("returnAmount").value);

    const npc = getNPC(id);

    if (!npc) {
        toast("Không tìm thấy NPC.");
        return;
    }

    if (!validAmount(amount)) {
        toast("Số tiền không hợp lệ.");
        return;
    }

    const freeCash = getNPCFreeCash(npc);

    if (amount > freeCash) {
        toast("Vượt quá tiền mặt khả dụng của NPC.");
        return;
    }

    if (amount > npc.capital) {
        toast("Không thể thu hồi nhiều hơn vốn góp còn lại.");
        return;
    }

    if (npc.status === "closed") {
        toast("NPC đã đóng cửa.");
        return;
    }

    commitTransaction(
        "NPC_CAPITAL_RETURN",
        "Thu hồi vốn từ " + npc.name,
        amount,
        () => {
            npc.cash -= amount;
            npc.capital -= amount;

            state.treasury.available += amount;
            state.treasury.totalNpcCapital -= amount;
        }
    );
}

function transferCapital() {
    const sourceId = document.getElementById("sourceNPC").value;
    const targetId = document.getElementById("targetNPC").value;
    const amount = Number(document.getElementById("transferAmount").value);

    const source = getNPC(sourceId);
    const target = getNPC(targetId);

    if (!source || !target) {
        toast("Không tìm thấy NPC.");
        return;
    }

    if (source.id === target.id) {
        toast("Không thể điều chuyển cho chính NPC đó.");
        return;
    }

    if (!validAmount(amount)) {
        toast("Số tiền không hợp lệ.");
        return;
    }

    if (amount > getNPCFreeCash(source)) {
        toast("NPC nguồn không đủ tiền khả dụng.");
        return;
    }

    if (amount > source.capital) {
        toast("Vượt quá vốn góp còn lại của NPC nguồn.");
        return;
    }

    if (source.status !== "active" || target.status !== "active") {
        toast("Cả hai NPC phải đang hoạt động.");
        return;
    }

    commitTransaction(
        "NPC_CAPITAL_TRANSFER",
        "Điều chuyển vốn: " + source.name + " → " + target.name,
        amount,
        () => {
            source.cash -= amount;
            source.capital -= amount;

            target.cash += amount;
            target.capital += amount;
        }
    );
}

/* =====================================================
   NPC ECONOMIC SIMULATION
===================================================== */

function randomFactor() {
    return 0.85 + Math.random() * 0.30;
}

function simulateNPC(npc) {
    if (npc.status !== "active") return;

    const revenue = Math.max(
        0,
        Math.round(npc.dailyRevenue * randomFactor())
    );

    const cogs = Math.round(
        revenue * npc.costRate / 100
    );

    const expense = Math.round(
        revenue * npc.expenseRate / 100
    );

    const taxBase = Math.max(
        0,
        revenue - cogs - expense
    );

    const tax = Math.round(
        taxBase * npc.taxRate / 100
    );

    const profit = revenue - cogs - expense - tax;

    npc.cash += revenue;
    npc.cash -= cogs + expense + tax;

    npc.totalRevenue += revenue;
    npc.totalExpense += cogs + expense + tax;

    if (profit >= 0) {
        npc.totalProfit += profit;
        npc.undistributedProfit += profit;
    } else {
        npc.totalLoss += Math.abs(profit);
    }

    // Split only from realized positive cash profit.
    distributeProfit(npc);

    // A depleted NPC stops operating.
    if (npc.cash <= 0) {
        npc.cash = 0;
        npc.status = "suspended";
    }

    return {
        revenue,
        cogs,
        expense,
        tax,
        profit
    };
}

/* =====================================================
   NPC PROFIT SPLIT
===================================================== */

function distributeProfit(npc) {
    const profit = money(npc.undistributedProfit);

    if (profit <= 0) return;

    const publisherRate = state.settings.publisherSplit;
    const npcRate = state.settings.npcSplit;

    if (publisherRate + npcRate !== 100) {
        throw new Error("Tỷ lệ Split phải bằng 100%.");
    }

    const publisherProfit = Math.floor(
        profit * publisherRate / 100
    );

    const reinvestProfit = profit - publisherProfit;

    if (publisherProfit > getNPCFreeCash(npc) + Math.ceil(npc.cash * npc.reserveRate / 100)) {
        throw new Error("Không đủ tiền mặt để phân phối lợi nhuận.");
    }

    if (publisherProfit > 0) {
        npc.cash -= publisherProfit;

        state.treasury.available += publisherProfit;
        state.treasury.profitReceived += publisherProfit;
    }

    // Reinvestment remains inside the NPC.
    // It is not new external capital.
    npc.undistributedProfit = 0;

    if (publisherProfit > 0 || reinvestProfit > 0) {
        recordLedger(
            "NPC_PROFIT_SPLIT",
            "Chia lợi nhuận NPC: " + npc.name,
            profit,
            {
                publisherProfit,
                reinvestProfit
            }
        );
    }
}

function simulateDay() {
    const backup = JSON.stringify(state);

    try {
        let totalRevenue = 0;
        let totalProfit = 0;
        let activeCount = 0;

        for (const npc of state.npcs) {
            if (npc.status !== "active") continue;

            const result = simulateNPC(npc);

            if (result) {
                totalRevenue += result.revenue;
                totalProfit += result.profit;
                activeCount++;
            }
        }

        state.settings.simulationDay++;

        state.settings.simulationDate = new Date(
            new Date(state.settings.simulationDate).getTime() +
            86400000
        ).toISOString();

        recordLedger(
            "SIMULATION_DAY",
            "Ngày mô phỏng " + state.settings.simulationDay,
            totalRevenue,
            {
                totalProfit,
                activeCount
            }
        );

        checkState();
        saveState();
        renderAll();

        toast(
            "Đã chạy một ngày. Doanh thu: " +
            formatMoney(totalRevenue)
        );

    } catch (error) {
        state = JSON.parse(backup);
        console.error(error);
        toast("Mô phỏng lỗi: " + error.message);
    }
}

function simulateDays(days) {
    if (!Number.isInteger(days) || days < 1 || days > 365) {
        toast("Số ngày mô phỏng không hợp lệ.");
        return;
    }

    for (let i = 0; i < days; i++) {
        simulateDay();
    }
}

/* =====================================================
   NPC STATUS
===================================================== */

function toggleNPCStatus(id) {
    const npc = getNPC(id);

    if (!npc) return;

    if (npc.status === "closed") {
        toast("NPC đã đóng cửa vĩnh viễn.");
        return;
    }

    if (npc.status === "active") {
        npc.status = "suspended";
    } else {
        if (npc.cash <= 0) {
            toast("NPC không còn tiền để hoạt động.");
            return;
        }

        npc.status = "active";
    }

    recordLedger(
        "NPC_STATUS_CHANGE",
        "Thay đổi trạng thái: " + npc.name,
        0
    );

    saveState();
    renderAll();
}

function closeNPC(id) {
    const npc = getNPC(id);

    if (!npc) return;

    if (!confirm(
        "Đóng NPC " + npc.name +
        "? NPC sẽ không thể hoạt động lại."
    )) return;

    if (npc.payable > 0) {
        toast("NPC còn nghĩa vụ thanh toán.");
        return;
    }

    npc.status = "closed";

    recordLedger(
        "NPC_CLOSED",
        "Đóng doanh nghiệp " + npc.name,
        0
    );

    saveState();
    renderAll();

    toast("NPC đã được đóng.");
}

/* =====================================================
   RENDER DASHBOARD
===================================================== */

function renderStats() {
    const totalCash = state.npcs.reduce(
        (sum, npc) => sum + npc.cash,
        0
    );

    const totalRevenue = state.npcs.reduce(
        (sum, npc) => sum + npc.totalRevenue,
        0
    );

    const totalProfit = state.npcs.reduce(
        (sum, npc) => sum + npc.totalProfit,
        0
    );

    const totalLoss = state.npcs.reduce(
        (sum, npc) => sum + npc.totalLoss,
        0
    );

    const items = [
        ["Quỹ phát hành khả dụng", state.treasury.available],
        ["Vốn NPC", state.treasury.totalNpcCapital],
        ["Tiền mặt NPC", totalCash],
        ["Lợi nhuận lũy kế", totalProfit - totalLoss]
    ];

    document.getElementById("stats").innerHTML =
        items.map(([label, value]) => `
            <div class="stat">
                <small>${label}</small>
                <strong>${formatMoney(value)}</strong>
            </div>
        `).join("");
}

function renderOverview() {
    const active = state.npcs.filter(
        npc => npc.status === "active"
    ).length;

    const revenue = state.npcs.reduce(
        (sum, npc) => sum + npc.totalRevenue,
        0
    );

    const profit = state.npcs.reduce(
        (sum, npc) => sum + npc.totalProfit - npc.totalLoss,
        0
    );

    document.getElementById("overview").innerHTML = `
        <div class="grid">

            <div class="card">
                <h3>Tình trạng nền kinh tế</h3>

                <div class="row">
                    <span>Ngày mô phỏng</span>
                    <b>${state.settings.simulationDay}</b>
                </div>

                <div class="row">
                    <span>NPC đang hoạt động</span>
                    <b class="good">${active}</b>
                </div>

                <div class="row">
                    <span>Tổng NPC</span>
                    <b>${state.npcs.length}</b>
                </div>

                <div class="row">
                    <span>Tổng doanh thu</span>
                    <b>${formatMoney(revenue)}</b>
                </div>

                <div class="row">
                    <span>Lợi nhuận ròng lũy kế</span>
                    <b class="${profit >= 0 ? "good" : "bad"}">
                        ${formatMoney(profit)}
                    </b>
                </div>
            </div>

            <div class="card">
                <h3>Điều khiển mô phỏng</h3>

                <p class="muted">
                    Chạy hoạt động kinh doanh của toàn bộ NPC.
                </p>

                <div class="actions">
                    <button onclick="simulateDay()">
                        Chạy 1 ngày
                    </button>

                    <button class="secondary"
                        onclick="simulateDays(30)">
                        Chạy 30 ngày
                    </button>
                </div>

                <p class="small">
                    Mỗi ngày mô phỏng sẽ tạo doanh thu,
                    chi phí, thuế và lợi nhuận ngẫu nhiên.
                </p>
            </div>

        </div>

        <div class="card" style="margin-top:14px">
            <h3>Quỹ phát hành</h3>

            <div class="row">
                <span>Vốn ban đầu</span>
                <b>${formatMoney(state.treasury.initialFund)}</b>
            </div>

            <div class="row">
                <span>Tiền nhận từ chia lợi nhuận</span>
                <b class="good">
                    ${formatMoney(state.treasury.profitReceived)}
                </b>
            </div>

            <div class="row">
                <span>Tổng vốn đang cấp cho NPC</span>
                <b>${formatMoney(state.treasury.totalNpcCapital)}</b>
            </div>

        </div>
    `;
}

/* =====================================================
   RENDER NPC LIST
===================================================== */

function renderNPCs() {
    const html = state.npcs.map(npc => `
        <div class="card">
            <div class="row">
                <div>
                    <h3>${escapeHTML(npc.name)}</h3>
                    <span class="tag">
                        ${escapeHTML(npc.industry)}
                    </span>
                </div>

                <span class="${
                    npc.status === "active" ? "good" : "bad"
                }">
                    ${escapeHTML(npc.status)}
                </span>
            </div>

            <div class="row">
                <span>Tiền mặt</span>
                <b>${formatMoney(npc.cash)}</b>
            </div>

            <div class="row">
                <span>Vốn góp còn lại</span>
                <b>${formatMoney(npc.capital)}</b>
            </div>

            <div class="row">
                <span>Tiền khả dụng</span>
                <b>${formatMoney(getNPCFreeCash(npc))}</b>
            </div>

            <div class="row">
                <span>Doanh thu lũy kế</span>
                <b>${formatMoney(npc.totalRevenue)}</b>
            </div>

            <div class="row">
                <span>Lợi nhuận lũy kế</span>
                <b class="${npc.totalProfit >= npc.totalLoss ? "good" : "bad"}">
                    ${formatMoney(npc.totalProfit - npc.totalLoss)}
                </b>
            </div>

            <div class="row">
                <span>Doanh thu/ngày dự kiến</span>
                <b>${formatMoney(npc.dailyRevenue)}</b>
            </div>

            <div class="actions">
                <button class="secondary"
                    onclick="toggleNPCStatus('${npc.id}')">
                    ${npc.status === "active" ? "Tạm dừng" : "Kích hoạt"}
                </button>

                <button class="danger"
                    onclick="closeNPC('${npc.id}')">
                    Đóng NPC
                </button>
            </div>
        </div>
    `).join("");

    document.getElementById("npcs").innerHTML = `
        <div class="card" style="margin-bottom:14px">
            <h3>Tạo doanh nghiệp NPC</h3>

            <div class="formgrid">

                <div>
                    <label>Tên doanh nghiệp</label>
                    <input id="npcName"
                        placeholder="Ví dụ: Nhà máy E">
                </div>

                <div>
                    <label>Ngành kinh doanh</label>
                    <select id="npcIndustry">
                        <option>Sản xuất</option>
                        <option>Thương mại</option>
                        <option>Nông nghiệp</option>
                        <option>Vận tải</option>
                        <option>Bất động sản</option>
                        <option>Dịch vụ</option>
                    </select>
                </div>

                <div>
                    <label>Vốn khởi tạo</label>
                    <input id="npcCapital"
                        type="number"
                        min="1"
                        step="1"
                        value="100000000">
                </div>

                <div>
                    <label>Doanh thu dự kiến/ngày</label>
                    <input id="npcRevenue"
                        type="number"
                        min="0"
                        step="1"
                        value="5000000">
                </div>

            </div>

            <div class="actions">
                <button onclick="createNPC()">
                    Tạo NPC
                </button>
            </div>
        </div>

        <div class="grid">
            ${html || '<div class="empty">Chưa có NPC.</div>'}
        </div>
    `;
}

/* =====================================================
   RENDER CAPITAL MANAGEMENT
===================================================== */

function npcOptions(selected = "") {
    return state.npcs.map(npc => `
        <option value="${npc.id}"
            ${npc.id === selected ? "selected" : ""}>
            ${escapeHTML(npc.name)}
        </option>
    `).join("");
}

function renderCapital() {
    document.getElementById("capital").innerHTML = `

        <div class="grid">

            <div class="card">
                <h3>Bổ sung vốn NPC</h3>

                <label>Chọn NPC</label>
                <select id="capitalNPC">
                    ${npcOptions()}
                </select>

                <label>Số vốn bổ sung</label>
                <input id="capitalAmount"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="Nhập số tiền">

                <div class="actions">
                    <button onclick="injectCapital()">
                        Xác nhận cấp vốn
                    </button>
                </div>
            </div>

            <div class="card">
                <h3>Thu hồi vốn NPC</h3>

                <label>Chọn NPC</label>
                <select id="returnNPC">
                    ${npcOptions()}
                </select>

                <label>Số tiền thu hồi</label>
                <input id="returnAmount"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="Nhập số tiền">

                <div class="actions">
                    <button onclick="returnCapital()">
                        Xác nhận thu hồi
                    </button>
                </div>

                <p class="small">
                    Chỉ thu hồi vốn góp còn lại trong giới hạn
                    tiền mặt khả dụng sau dự trữ và nghĩa vụ.
                </p>
            </div>

            <div class="card">
                <h3>Điều chuyển vốn NPC</h3>

                <label>NPC nguồn</label>
                <select id="sourceNPC">
                    ${npcOptions()}
                </select>

                <label>NPC nhận</label>
                <select id="targetNPC">
                    ${npcOptions()}
                </select>

                <label>Số tiền điều chuyển</label>
                <input id="transferAmount"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="Nhập số tiền">

                <div class="actions">
                    <button onclick="transferCapital()">
                        Xác nhận điều chuyển
                    </button>
                </div>
            </div>

            <div class="card">
                <h3>Chính sách Split</h3>

                <div class="row">
                    <span>Nhà phát hành</span>
                    <b>${state.settings.publisherSplit}%</b>
                </div>

                <div class="row">
                    <span>NPC tái đầu tư</span>
                    <b>${state.settings.npcSplit}%</b>
                </div>

                <p class="small">
                    Lợi nhuận được chia sau khi đã ghi nhận
                    chi phí và thuế mô phỏng.
                </p>

                <div class="actions">
                    <button class="secondary"
                        onclick="editSplit()">
                        Điều chỉnh Split
                    </button>
                </div>
            </div>

        </div>

        <div class="card" style="margin-top:14px">
            <h3>Tổng hợp vốn NPC</h3>

            <table>
                <thead>
                    <tr>
                        <th>NPC</th>
                        <th class="num">Vốn góp</th>
                        <th class="num">Tiền mặt</th>
                        <th class="num">Khả dụng</th>
                    </tr>
                </thead>

                <tbody>
                    ${state.npcs.map(npc => `
                        <tr>
                            <td>${escapeHTML(npc.name)}</td>
                            <td class="num">${formatMoney(npc.capital)}</td>
                            <td class="num">${formatMoney(npc.cash)}</td>
                            <td class="num">${formatMoney(getNPCFreeCash(npc))}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

function editSplit() {
    const publisher = prompt(
        "Nhập tỷ lệ lợi nhuận nhà phát hành (%):",
        state.settings.publisherSplit
    );

    if (publisher === null) return;

    const value = Number(publisher);

    if (
        !Number.isInteger(value) ||
        value < 0 ||
        value > 100
    ) {
        toast("Tỷ lệ phải từ 0 đến 100.");
        return;
    }

    commitTransaction(
        "SPLIT_POLICY_CHANGE",
        "Điều chỉnh chính sách Split",
        0,
        () => {
            state.settings.publisherSplit = value;
            state.settings.npcSplit = 100 - value;
        }
    );
}

/* =====================================================
   RENDER LEDGER
===================================================== */

function renderLedger() {
    const rows = state.ledger.slice(0, 300).map(item => `
        <tr>
            <td>${escapeHTML(item.id)}</td>
            <td>${escapeHTML(item.type)}</td>
            <td>${escapeHTML(item.description)}</td>
            <td class="num">${formatMoney(item.amount)}</td>
            <td>${formatDate(item.timestamp)}</td>
        </tr>
    `).join("");

    document.getElementById("ledger").innerHTML = `
        <div class="card">
            <h3>Sổ cái giao dịch</h3>

            <p class="small">
                Hiển thị 300 giao dịch gần nhất.
                Lưu ý: bản MVP chưa phải hệ thống kế toán kép
                hay nhật ký chống chỉnh sửa trên máy chủ.
            </p>

            <div style="overflow-x:auto">
                <table>
                    <thead>
                        <tr>
                            <th>Mã giao dịch</th>
                            <th>Loại</th>
                            <th>Nội dung</th>
                            <th class="num">Số tiền</th>
                            <th>Thời gian</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${rows || `
                            <tr>
                                <td colspan="5" class="empty">
                                    Chưa có giao dịch.
                                </td>
                            </tr>
                        `}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

/* =====================================================
   SETTINGS
===================================================== */

function renderSettings() {
    document.getElementById("settings").innerHTML = `
        <div class="card">
            <h3>Cài đặt nền kinh tế</h3>

            <div class="row">
                <span>Tỷ giá quy ước</span>
                <b>1.000 game = 1 VND</b>
            </div>

            <div class="row">
                <span>Ngày mô phỏng</span>
                <b>${state.settings.simulationDay}</b>
            </div>

            <div class="row">
                <span>Thuế lợi nhuận mô phỏng</span>
                <b>${state.settings.taxRate}%</b>
            </div>

            <div class="row">
                <span>Dự trữ NPC</span>
                <b>10%</b>
            </div>

            <div class="actions">
                <button class="secondary"
                    onclick="exportData()">
                    Xuất JSON
                </button>

                <button class="danger"
                    onclick="resetGame()">
                    Khởi tạo lại trò chơi
                </button>
            </div>

            <p class="small">
                Khởi tạo lại sẽ xóa dữ liệu hiện tại.
                Hãy xuất JSON trước khi thực hiện.
            </p>
        </div>
    `;
}

/* =====================================================
   NAVIGATION
===================================================== */

function setupTabs() {
    document.querySelectorAll(".tab").forEach(button => {
        button.addEventListener("click", () => {
            const target = button.dataset.tab;

            document.querySelectorAll(".tab").forEach(tab => {
                tab.classList.remove("active");
            });

            document.querySelectorAll(".panel").forEach(panel => {
                panel.classList.remove("active");
            });

            button.classList.add("active");

            const panel = document.getElementById(target);

            if (panel) {
                panel.classList.add("active");
            }
        });
    });
}

/* =====================================================
   EXPORT / IMPORT
===================================================== */

function exportData() {
    const content = JSON.stringify(state, null, 2);

    const blob = new Blob(
        [content],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;
    a.download = "real-economy-backup-" +
        new Date().toISOString().slice(0, 10) +
        ".json";

    a.click();

    URL.revokeObjectURL(url);

    toast("Đã xuất dữ liệu.");
}

function importData(file) {
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
        try {
            const imported = JSON.parse(reader.result);

            if (
                !imported ||
                imported.version !== GAME.version ||
                !imported.treasury ||
                !Array.isArray(imported.npcs) ||
                !Array.isArray(imported.ledger) ||
                !imported.settings
            ) {
                throw new Error("Sai cấu trúc dữ liệu.");
            }

            const oldState = state;
            state = imported;

            try {
                checkState();
            } catch (error) {
                state = oldState;
                throw error;
            }

            if (!saveState()) {
                state = oldState;
                throw new Error("Không lưu được dữ liệu.");
            }

            renderAll();
            toast("Nhập dữ liệu thành công.");

        } catch (error) {
            console.error(error);
            toast("File JSON không hợp lệ: " + error.message);
        }
    };

    reader.readAsText(file);
}

function resetGame() {
    if (!confirm(
        "Bạn có chắc chắn muốn xóa toàn bộ dữ liệu và bắt đầu lại?"
    )) return;

    state = createInitialState();

    saveState();
    renderAll();

    toast("Đã khởi tạo lại nền kinh tế.");
}

/* =====================================================
   RENDER ALL
===================================================== */

function renderAll() {
    renderStats();
    renderOverview();
    renderNPCs();
    renderCapital();
    renderLedger();
    renderSettings();
}

/* =====================================================
   INITIALIZATION
===================================================== */

function init() {
    loadState();

    setupTabs();

    const exportBtn = document.getElementById("exportBtn");

    if (exportBtn) {
        exportBtn.addEventListener("click", exportData);
    }

    const importFile = document.getElementById("importFile");

    if (importFile) {
        importFile.addEventListener("change", event => {
            const file = event.target.files[0];

            importData(file);

            event.target.value = "";
        });
    }

    renderAll();

    console.log("Real Economy MVP 0.1 initialized.");
}

document.addEventListener("DOMContentLoaded", init);
