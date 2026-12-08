(function (global) {
  const COLORS = ["#3ecf8e", "#f0b429", "#60a5fa", "#c084fc", "#fb7185", "#38bdf8"];

  function resizeCanvas(canvas) {
    const cssWidth = Math.max(1, Math.floor(canvas.clientWidth || canvas.width || 320));
    const cssHeight = Math.max(1, Math.floor(canvas.clientHeight || 160));
    canvas.width = cssWidth;
    canvas.height = cssHeight;
    return { width: cssWidth, height: cssHeight, ctx: canvas.getContext("2d") };
  }

  function categorySum(cat, bands) {
    let sum = 0;
    bands.forEach(function (band) {
      sum += Number((cat.values && cat.values[band]) || 0);
    });
    return sum;
  }

  function maxCategorySum(categories, bands) {
    let max = 0;
    (categories || []).forEach(function (cat) {
      const sum = categorySum(cat, bands);
      if (sum > max) max = sum;
    });
    return max;
  }

  function maxOf(values) {
    let max = 0;
    (values || []).forEach(function (value) {
      const n = Number(value);
      if (Number.isFinite(n) && n > max) max = n;
    });
    return max;
  }

  /// Round scale ceiling up to 1/2/5 × 10^n so ticks stay readable.
  function niceCeil(value) {
    if (!(value > 0) || !Number.isFinite(value)) return 1;
    const exp = Math.floor(Math.log10(value));
    const base = Math.pow(10, exp);
    const norm = value / base;
    let nice = 1;
    if (norm <= 1) nice = 1;
    else if (norm <= 2) nice = 2;
    else if (norm <= 5) nice = 5;
    else nice = 10;
    return nice * base;
  }

  function formatAxis(value, digits) {
    if (!Number.isFinite(value)) return "—";
    if (Math.abs(value) >= 1000) return (value / 1000).toFixed(1) + "k";
    const d = Number.isFinite(digits) ? digits : value < 10 ? 2 : 0;
    const fixed = value.toFixed(d);
    return fixed.replace(/\.?0+$/, "") || "0";
  }

  function axisDigits(max) {
    if (!(max > 0)) return 0;
    if (max < 1) return 2;
    if (max < 10) return 2;
    if (max < 100) return 1;
    return 0;
  }

  function drawEmpty(ctx, height, label) {
    ctx.fillStyle = "#93a4c7";
    ctx.font = "12px Segoe UI, sans-serif";
    ctx.fillText(label || "No data", 12, height / 2);
  }

  function drawGrid(ctx, left, top, plotW, plotH, max, rightMax) {
    const leftDigits = axisDigits(max);
    const rightDigits = axisDigits(rightMax);
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.beginPath();
    for (let g = 0; g <= 3; g += 1) {
      const y = top + (plotH * g) / 3;
      ctx.moveTo(left, y);
      ctx.lineTo(left + plotW, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#93a4c7";
    ctx.font = "11px Segoe UI, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let g = 0; g <= 3; g += 1) {
      const value = max * (1 - g / 3);
      const y = top + (plotH * g) / 3;
      ctx.fillText(formatAxis(value, leftDigits), left - 6, y);
    }
    if (!(rightMax > 0)) return;
    ctx.textAlign = "left";
    for (let g = 0; g <= 3; g += 1) {
      const value = rightMax * (1 - g / 3);
      const y = top + (plotH * g) / 3;
      ctx.fillText(formatAxis(value, rightDigits), left + plotW + 6, y);
    }
  }

  function drawStackedBars(ctx, categories, bands, opts, layout) {
    const n = categories.length;
    const slot = layout.plotW / n;
    const barW = Math.max(6, Math.min(42, slot * 0.62));
    const labelStep = slot < 16 ? Math.ceil(16 / Math.max(slot, 1)) : 1;
    const showValues = !!opts.valueLabels && n <= 16;
    const valueDigits = axisDigits(layout.max);
    categories.forEach(function (cat, index) {
      const xCenter = layout.left + slot * index + slot / 2;
      let y = layout.top + layout.plotH;
      let topValue = 0;
      bands.forEach(function (band, bandIndex) {
        const value = Number((cat.values && cat.values[band]) || 0);
        if (!(value > 0)) return;
        topValue += value;
        const h = (value / layout.max) * layout.plotH;
        y -= h;
        ctx.fillStyle = (opts.bandColors && opts.bandColors[band]) || COLORS[bandIndex % COLORS.length];
        ctx.fillRect(xCenter - barW / 2, y, barW, h);
      });
      if (showValues && topValue > 0) {
        ctx.fillStyle = "#e8eefc";
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.font = "10px Segoe UI, sans-serif";
        ctx.fillText(formatAxis(topValue, valueDigits), xCenter, y - 2);
      }
      if (index % labelStep !== 0) return;
      ctx.fillStyle = "#e8eefc";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = slot < 20 ? "10px Segoe UI, sans-serif" : "11px Segoe UI, sans-serif";
      ctx.fillText(String(cat.label || "").slice(0, 12), xCenter, layout.top + layout.plotH + 6);
    });
  }

  function drawOverlayLine(ctx, values, color, layout, rightMax) {
    if (!(rightMax > 0) || !values || !values.length) return;
    const n = values.length;
    const slot = layout.plotW / n;
    ctx.strokeStyle = color || "#c084fc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    values.forEach(function (value, index) {
      const nVal = Number(value);
      if (!Number.isFinite(nVal)) return;
      const x = layout.left + slot * index + slot / 2;
      const y = layout.top + layout.plotH - (nVal / rightMax) * layout.plotH;
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    });
    if (started) ctx.stroke();
    ctx.fillStyle = color || "#c084fc";
    values.forEach(function (value, index) {
      const nVal = Number(value);
      if (!Number.isFinite(nVal)) return;
      const x = layout.left + slot * index + slot / 2;
      const y = layout.top + layout.plotH - (nVal / rightMax) * layout.plotH;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawLegend(ctx, bands, opts, left) {
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    let lx = left;
    bands.forEach(function (band, bandIndex) {
      const color = (opts.bandColors && opts.bandColors[band]) || COLORS[bandIndex % COLORS.length];
      ctx.fillStyle = color;
      ctx.fillRect(lx, 2, 10, 10);
      ctx.fillStyle = "#93a4c7";
      ctx.fillText(band, lx + 14, 1);
      lx += ctx.measureText(band).width + 28;
    });
    if (opts.overlay && opts.overlay.label) {
      ctx.strokeStyle = opts.overlay.color || "#c084fc";
      ctx.beginPath();
      ctx.moveTo(lx, 7);
      ctx.lineTo(lx + 14, 7);
      ctx.stroke();
      ctx.fillStyle = "#93a4c7";
      ctx.fillText(opts.overlay.label, lx + 18, 1);
    }
  }

  function paintCategoryBars(canvas, categories, options, hoverIndex) {
    const opts = options || {};
    if (!canvas) return null;
    const size = resizeCanvas(canvas);
    const ctx = size.ctx;
    ctx.clearRect(0, 0, size.width, size.height);
    const overlay = opts.overlay || null;
    const left = 52;
    const right = overlay ? 52 : 8;
    const top = 22;
    const bottom = 36;
    const plotW = Math.max(1, size.width - left - right);
    const plotH = Math.max(1, size.height - top - bottom);
    const bands = opts.bands || ["total"];
    const rawMax = maxCategorySum(categories, bands);
    const rawRight = overlay ? maxOf(overlay.values) : 0;
    if (!(rawMax > 0) || !(categories || []).length) {
      drawEmpty(ctx, size.height, opts.emptyLabel);
      return null;
    }
    const max = niceCeil(rawMax);
    const rightMax = overlay ? niceCeil(rawRight) : 0;
    const layout = { left: left, top: top, plotW: plotW, plotH: plotH, max: max };
    drawGrid(ctx, left, top, plotW, plotH, max, rightMax);
    drawStackedBars(ctx, categories, bands, opts, layout);
    if (overlay) {
      drawOverlayLine(ctx, overlay.values, overlay.color, layout, rightMax);
    }
    if (opts.legend) {
      drawLegend(ctx, bands, opts, left);
    }
    if (
      hoverIndex >= 0 &&
      categories[hoverIndex] &&
      global.WattcycleReportsBarHover
    ) {
      global.WattcycleReportsBarHover.paintTooltip(
        ctx,
        layout,
        categories[hoverIndex],
        bands,
        hoverIndex,
        categories.length,
        function (value) {
          return formatAxis(value, axisDigits(max));
        }
      );
    }
    return { layout: layout, bands: bands };
  }

  function drawCategoryBars(canvas, categories, options) {
    const opts = options || {};
    if (!canvas) return;
    const hoverApi = global.WattcycleReportsBarHover;
    const prevHover = hoverApi ? hoverApi.currentHover(canvas) : -1;
    const painted = paintCategoryBars(canvas, categories, opts, prevHover);
    if (!painted || !hoverApi) return;
    hoverApi.attach(canvas, {
      categories: categories,
      bands: painted.bands,
      layout: painted.layout,
      paint: function (nextHover) {
        paintCategoryBars(canvas, categories, opts, nextHover);
      },
    });
  }

  global.WattcycleReportsBars = {
    drawCategoryBars: drawCategoryBars,
    niceCeil: niceCeil,
    formatAxis: formatAxis,
  };
})(window);
