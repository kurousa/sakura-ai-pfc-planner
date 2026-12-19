const SAMPLE_INGREDIENTS = `【冷蔵】
・緑豆もやし 300g
・ほうとう鍋セット 2〜3人分
・プレーンヨーグルト（低脂肪） 400g
・もめん豆腐（小分け） 150g×2
・小粒納豆 30g×4
【青果】
・バナナ 5本
・ミニトマト 130g
・カットキャベツ 1/2カット
・きのこセット（しめじ・えのき等） 1パック
・玉ねぎ 3個
・人参 2本
【冷凍】
・鶏ムネ肉 350g
・味付き豚ロース（醤油味） 270g
・冷凍チャーハン 230g×2
【常温】
・さば水煮缶 150g×3
・パックごはん 200g×10`;

let latestPlan = null;

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

function renderPlan(resp) {
  latestPlan = resp.plan;
  const plan = resp.plan;

  document.getElementById("resultSection").classList.remove("hidden");
  document.getElementById("metaInfo").textContent =
    `モデル: ${resp.model} ｜ ${resp.cached ? "⚡ キャッシュ返却（無料枠消費なし）" : "🆕 新規生成"}` +
    (resp.retried ? " ｜ 🔁 制約自動修正リトライ実施" : "");
  document.getElementById("summaryText").textContent = plan.summary;

  const assumptionsEl = document.getElementById("assumptionsList");
  assumptionsEl.replaceChildren(
    ...(plan.assumptions || []).map((a) => createEl("li", null, a))
  );

  const warningBox = document.getElementById("warningBox");
  const warningList = document.getElementById("warningList");
  const warnings = resp.warnings || [];
  if (warnings.length > 0) {
    warningList.replaceChildren(...warnings.map((w) => createEl("li", null, w)));
    warningBox.classList.remove("hidden");
  } else {
    warningList.replaceChildren();
    warningBox.classList.add("hidden");
  }

  const daysEl = document.getElementById("tabDays");
  const dayCards = plan.days.map((d) => {
    const card = createEl(
      "div",
      "bg-white rounded-xl shadow-sm border border-slate-200 p-5 space-y-3"
    );

    const header = createEl(
      "div",
      "flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2"
    );
    header.append(
      createEl("h3", "font-bold text-slate-900", d.label),
      createEl(
        "span",
        "text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full",
        `合計 ${d.daily_calories_kcal} kcal ｜ P:${d.daily_protein_g}g / F:${d.daily_fat_g}g / C:${d.daily_carbs_g}g`
      )
    );

    const mealsWrap = createEl("div", "space-y-3");
    for (const m of d.meals) {
      const mealCard = createEl(
        "div",
        "border border-slate-200 rounded-lg p-3.5 bg-slate-50/60 space-y-2"
      );

      const topRow = createEl(
        "div",
        "flex flex-wrap items-center justify-between gap-2"
      );
      const titleDiv = createEl("div", "font-semibold text-slate-900");
      titleDiv.append(
        createEl(
          "span",
          "inline-block text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded mr-1.5",
          m.slot
        ),
        document.createTextNode(String(m.name ?? ""))
      );
      const nutritionDiv = createEl(
        "div",
        "text-xs font-medium text-slate-600",
        `${m.calories_kcal} kcal（P:${m.protein_g}g / F:${m.fat_g}g / C:${m.carbs_g}g）`
      );
      topRow.append(titleDiv, nutritionDiv);

      const eqRow = createEl("div", "flex flex-wrap gap-1.5");
      eqRow.append(
        ...(m.equipments || []).map((eq) =>
          createEl(
            "span",
            "text-xs bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full",
            `🔧 ${eq}`
          )
        )
      );

      const ingredientsDiv = createEl("div", "text-xs text-slate-600");
      ingredientsDiv.append(
        createEl("strong", null, "使用食材:"),
        document.createTextNode(` ${(m.used_ingredients || []).join("、")}`)
      );

      const stepsList = createEl(
        "ol",
        "text-xs text-slate-700 list-decimal pl-5 space-y-0.5"
      );
      stepsList.append(...(m.steps || []).map((s) => createEl("li", null, s)));

      mealCard.append(topRow, eqRow, ingredientsDiv, stepsList);
      mealsWrap.append(mealCard);
    }

    card.append(header, mealsWrap);
    return card;
  });
  daysEl.replaceChildren(...dayCards);

  const usageEl = document.getElementById("tabUsage");
  if (plan.ingredient_usage && plan.ingredient_usage.length > 0) {
    const table = createEl("table", "w-full text-sm text-left border-collapse");
    const thead = document.createElement("thead");
    const headRow = createEl("tr", "border-b border-slate-200 text-slate-600");
    headRow.append(
      createEl("th", "py-2 pr-4", "食材"),
      createEl("th", "py-2", "消費スケジュール")
    );
    thead.append(headRow);

    const tbody = document.createElement("tbody");
    for (const u of plan.ingredient_usage) {
      const row = createEl("tr", "border-b border-slate-100");
      row.append(
        createEl("td", "py-2 pr-4 font-medium text-slate-800", u.ingredient),
        createEl("td", "py-2 text-slate-600", u.schedule)
      );
      tbody.append(row);
    }

    table.append(thead, tbody);
    usageEl.replaceChildren(table);
  } else {
    usageEl.replaceChildren(
      createEl("p", "text-sm text-slate-500", "食材消費マップ情報はありません。")
    );
  }
}

function planToMarkdown(plan) {
  const lines = ["# 7日間PFC献立プラン", "", plan.summary, ""];
  if (plan.ingredient_usage && plan.ingredient_usage.length > 0) {
    lines.push("## 食材使い切りマップ", "", "| 食材 | 消費スケジュール |", "| :--- | :--- |");
    for (const u of plan.ingredient_usage) {
      lines.push(`| ${u.ingredient} | ${u.schedule} |`);
    }
    lines.push("");
  }
  lines.push("## 日別献立・手順", "");
  for (const d of plan.days) {
    lines.push(
      `### ${d.label}（${d.daily_calories_kcal} kcal / P:${d.daily_protein_g}g F:${d.daily_fat_g}g C:${d.daily_carbs_g}g）`
    );
    for (const m of d.meals) {
      lines.push(
        `- **${m.slot}：${m.name}**（${m.calories_kcal} kcal / P:${m.protein_g}g F:${m.fat_g}g C:${m.carbs_g}g）`
      );
      lines.push(`  - 器具: ${m.equipments.join("、")}`);
      lines.push(`  - 食材: ${m.used_ingredients.join("、")}`);
      m.steps.forEach((s, idx) => lines.push(`  ${idx + 1}. ${s}`));
    }
    lines.push("");
  }
  return lines.join("\n");
}

document.getElementById("sampleBtn").addEventListener("click", () => {
  document.getElementById("ingredients").value = SAMPLE_INGREDIENTS;
});

document.getElementById("generateBtn").addEventListener("click", async () => {
  const errorBox = document.getElementById("errorBox");
  const loadingMsg = document.getElementById("loadingMsg");
  const btn = document.getElementById("generateBtn");

  errorBox.classList.add("hidden");
  const ingredients_text = document.getElementById("ingredients").value.trim();
  const target_calories = Number(document.getElementById("calories").value) || 1650;
  const start_timing = document.getElementById("startTiming").value;
  const equipments = Array.from(
    document.querySelectorAll('input[name="equipments"]:checked')
  ).map((el) => el.value);

  if (ingredients_text.length < 5) {
    errorBox.textContent = "食材リストを5文字以上で入力してください（サンプルボタンも利用できます）。";
    errorBox.classList.remove("hidden");
    return;
  }
  if (equipments.length === 0) {
    errorBox.textContent = "使用可能な調理器具を1つ以上選択してください。";
    errorBox.classList.remove("hidden");
    return;
  }

  btn.disabled = true;
  loadingMsg.classList.remove("hidden");

  try {
    const res = await fetch("/api/plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ingredients_text,
        target_calories,
        equipments,
        start_timing,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.detail || `エラーが発生しました (HTTP ${res.status})`);
    }
    renderPlan(data);
  } catch (err) {
    errorBox.textContent = err.message || "通信エラーが発生しました。";
    errorBox.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    loadingMsg.classList.add("hidden");
  }
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.remove("border-indigo-600", "text-indigo-600");
      b.classList.add("border-transparent", "text-slate-500");
    });
    btn.classList.add("border-indigo-600", "text-indigo-600");
    btn.classList.remove("border-transparent", "text-slate-500");

    document.getElementById("tabDays").classList.toggle("hidden", tab !== "days");
    document.getElementById("tabUsage").classList.toggle("hidden", tab !== "usage");
  });
});

document.getElementById("copyMdBtn").addEventListener("click", async () => {
  if (!latestPlan) return;
  await navigator.clipboard.writeText(planToMarkdown(latestPlan));
  const btn = document.getElementById("copyMdBtn");
  const prev = btn.textContent;
  btn.textContent = "✅ コピーしました";
  setTimeout(() => (btn.textContent = prev), 2000);
});
