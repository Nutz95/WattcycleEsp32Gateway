(function (global) {
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function labeledInput(labelText, input) {
    const label = el("label", "tariff-field");
    label.appendChild(document.createTextNode(labelText));
    label.appendChild(input);
    return label;
  }

  function numberInput(value, min, max, step) {
    const input = document.createElement("input");
    input.type = "number";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    return input;
  }

  function textInput(value, maxLength, placeholder) {
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = maxLength;
    input.value = value || "";
    if (placeholder) input.placeholder = placeholder;
    return input;
  }

  global.WattcycleTariffDom = {
    el: el,
    labeledInput: labeledInput,
    numberInput: numberInput,
    textInput: textInput,
  };
})(window);
