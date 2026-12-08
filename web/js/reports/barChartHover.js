(function (global) {
  const barState = new WeakMap();

  function categoryIndexAt(layout, categories, pointerX) {
    const n = (categories || []).length;
    if (!(n > 0) || typeof pointerX !== "number") return -1;
    if (pointerX < layout.left || pointerX > layout.left + layout.plotW) return -1;
    const slot = layout.plotW / n;
    const index = Math.floor((pointerX - layout.left) / slot);
    if (index < 0 || index >= n) return -1;
    return index;
  }

  function bandLines(cat, bands, formatAxis) {
    const lines = [];
    let total = 0;
    (bands || []).forEach(function (band) {
      const value = Number((cat.values && cat.values[band]) || 0);
      if (!(value > 0)) return;
      total += value;
      lines.push(band + " " + formatAxis(value));
    });
    if (total > 0) lines.push("Total " + formatAxis(total));
    return lines;
  }

  function paintTooltip(ctx, layout, cat, bands, hoverIndex, n, formatAxis) {
    const lines = bandLines(cat, bands, formatAxis);
    if (!lines.length) return;
    const slot = layout.plotW / n;
    const xCenter = layout.left + slot * hoverIndex + slot / 2;
    const label = String(cat.label || "");
    const body = [label].concat(lines);
    ctx.font = "11px Segoe UI, sans-serif";
    let maxW = 0;
    body.forEach(function (line) {
      maxW = Math.max(maxW, ctx.measureText(line).width);
    });
    const pad = 6;
    const lineH = 14;
    const boxW = maxW + pad * 2;
    const boxH = body.length * lineH + pad;
    let boxX = xCenter - boxW / 2;
    boxX = Math.max(layout.left, Math.min(boxX, layout.left + layout.plotW - boxW));
    const boxY = Math.max(2, layout.top - 2);
    ctx.fillStyle = "rgba(12, 18, 32, 0.92)";
    ctx.strokeStyle = "rgba(232, 238, 252, 0.35)";
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = "#e8eefc";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    body.forEach(function (line, i) {
      ctx.fillText(line, boxX + pad, boxY + pad / 2 + i * lineH);
    });
  }

  function redraw(canvas, pointerX) {
    const state = barState.get(canvas);
    if (!state || !state.paint) return;
    const hoverIndex = categoryIndexAt(state.layout, state.categories, pointerX);
    state.pointerX = pointerX;
    state.hoverIndex = hoverIndex;
    state.paint(hoverIndex);
  }

  function bindPointer(canvas) {
    if (!canvas || canvas.dataset.barHoverBound === "1") return;
    canvas.dataset.barHoverBound = "1";
    canvas.style.touchAction = "none";
    canvas.addEventListener("pointermove", function (event) {
      const rect = canvas.getBoundingClientRect();
      redraw(
        canvas,
        ((event.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width
      );
    });
    canvas.addEventListener("pointerleave", function () {
      redraw(canvas, undefined);
    });
  }

  function attach(canvas, model) {
    if (!canvas || !model) return -1;
    bindPointer(canvas);
    const prev = barState.get(canvas);
    const pointerX = prev && prev.pointerX;
    const hoverIndex = categoryIndexAt(model.layout, model.categories, pointerX);
    barState.set(canvas, {
      categories: model.categories,
      bands: model.bands,
      layout: model.layout,
      paint: model.paint,
      pointerX: pointerX,
      hoverIndex: hoverIndex,
    });
    return hoverIndex;
  }

  function currentHover(canvas) {
    const state = barState.get(canvas);
    return state && typeof state.hoverIndex === "number" ? state.hoverIndex : -1;
  }

  global.WattcycleReportsBarHover = {
    attach: attach,
    paintTooltip: paintTooltip,
    currentHover: currentHover,
    categoryIndexAt: categoryIndexAt,
  };
})(window);
