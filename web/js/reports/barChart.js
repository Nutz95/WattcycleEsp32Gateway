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

  function drawEmpty(ctx, height, label) {
    ctx.fillStyle = "#93a4c7";
    ctx.font = "12px Segoe UI, sans-serif";
    ctx.fillText(label || "No data", 12, height / 2);
  }

  function drawGrid(ctx, left, top, plotW, plotH, max) {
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
      ctx.fillText(value >= 1000 ? (value / 1000).toFixed(1) + "k" : value.toFixed(0), left - 6, y);
    }
  }

  function drawStackedBars(ctx, categories, bands, opts, layout) {
    const n = categories.length;
    const slot = layout.plotW / n;
    const barW = Math.max(6, Math.min(42, slot * 0.62));
    const labelStep = slot < 16 ? Math.ceil(16 / Math.max(slot, 1)) : 1;
    categories.forEach(function (cat, index) {
      const xCenter = layout.left + slot * index + slot / 2;
      let y = layout.top + layout.plotH;
      bands.forEach(function (band, bandIndex) {
        const value = Number((cat.values && cat.values[band]) || 0);
        if (!(value > 0)) return;
        const h = (value / layout.max) * layout.plotH;
        y -= h;
        ctx.fillStyle = (opts.bandColors && opts.bandColors[band]) || COLORS[bandIndex % COLORS.length];
        ctx.fillRect(xCenter - barW / 2, y, barW, h);
      });
      if (index % labelStep !== 0) return;
      ctx.fillStyle = "#e8eefc";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.font = slot < 20 ? "10px Segoe UI, sans-serif" : "11px Segoe UI, sans-serif";
      ctx.fillText(String(cat.label || "").slice(0, 12), xCenter, layout.top + layout.plotH + 6);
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
  }

  function drawCategoryBars(canvas, categories, options) {
    const opts = options || {};
    if (!canvas) return;
    const size = resizeCanvas(canvas);
    const ctx = size.ctx;
    ctx.clearRect(0, 0, size.width, size.height);
    const left = 44;
    const right = 8;
    const top = 18;
    const bottom = 36;
    const plotW = Math.max(1, size.width - left - right);
    const plotH = Math.max(1, size.height - top - bottom);
    const bands = opts.bands || ["total"];
    const max = maxCategorySum(categories, bands);
    if (!(max > 0) || !(categories || []).length) {
      drawEmpty(ctx, size.height, opts.emptyLabel);
      return;
    }
    drawGrid(ctx, left, top, plotW, plotH, max);
    drawStackedBars(ctx, categories, bands, opts, {
      left: left,
      top: top,
      plotW: plotW,
      plotH: plotH,
      max: max,
    });
    if (opts.legend) {
      drawLegend(ctx, bands, opts, left);
    }
  }

  global.WattcycleReportsBars = { drawCategoryBars: drawCategoryBars };
})(window);
