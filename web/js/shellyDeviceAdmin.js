(function (global) {
  function postJson(url, body) {
    return fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then(function (res) {
      if (!res.ok) {
        throw new Error("request failed");
      }
      return res.json().catch(function () {
        return {};
      });
    });
  }

  function ensureBubble(ctx, host, deviceId) {
    let bubble = host.querySelector("[" + ctx.dataAttr + '="' + deviceId + '"]');
    if (bubble) return bubble;
    bubble = document.createElement("article");
    bubble.className = ctx.bubbleClass;
    bubble.setAttribute(ctx.dataAttr, deviceId);
    bubble.innerHTML =
      '<div class="plug-bubble-head">' +
      '<p class="plug-bubble-title"></p>' +
      '<p class="plug-bubble-id hint"></p>' +
      "</div>" +
      '<p class="plug-bubble-power"></p>' +
      '<div class="plug-bubble-metrics"></div>' +
      '<div class="plug-bubble-edit"></div>' +
      '<div class="plug-bubble-actions"></div>';
    host.appendChild(bubble);
    return bubble;
  }

  function pruneHost(ctx, host, keepIds, emptyText) {
    Array.prototype.slice.call(host.children).forEach(function (child) {
      const id = child.getAttribute(ctx.dataAttr);
      if (!id || keepIds.indexOf(id) < 0) child.remove();
    });
    const empty = host.querySelector("[data-empty]");
    if (keepIds.length === 0) {
      if (!empty) {
        const note = document.createElement("p");
        note.className = "hint";
        note.setAttribute("data-empty", "1");
        note.textContent = emptyText;
        host.appendChild(note);
      } else {
        empty.textContent = emptyText;
      }
    } else if (empty) {
      empty.remove();
    }
  }

  function bindNameInput(ctx, bubble, deviceId, serverName) {
    const edit = bubble.querySelector(".plug-bubble-edit");
    let input = edit.querySelector("input");
    if (!input) {
      input = document.createElement("input");
      input.type = "text";
      input.maxLength = 24;
      input.placeholder = "Display name";
      input.addEventListener("input", function () {
        ctx.drafts.beginEdit(ctx.nameFieldPrefix + deviceId, input.value);
      });
      edit.appendChild(input);
    }
    if (document.activeElement !== input) {
      input.value = ctx.drafts.overlay(ctx.nameFieldPrefix + deviceId, serverName || "");
    }
    return input;
  }

  function paintAuthorizedBubble(ctx, device) {
    const bubble = ensureBubble(ctx, ctx.authorizedHost, device.id);
    ctx.paintMetrics(bubble, device, device.name || device.id);
    const input = bindNameInput(ctx, bubble, device.id, device.name || "");
    const actions = bubble.querySelector(".plug-bubble-actions");
    if (actions.getAttribute("data-bound")) return;
    actions.setAttribute("data-bound", "1");
    const renameBtn = document.createElement("button");
    renameBtn.type = "button";
    renameBtn.textContent = "Rename";
    renameBtn.addEventListener("click", function () {
      const name = input.value;
      postJson(ctx.apiBase + "/rename", { id: device.id, name: name }).then(function (body) {
        ctx.drafts.confirm(
          ctx.nameFieldPrefix + device.id,
          body.name != null ? body.name : name
        );
        ctx.refresh();
      });
    });
    const revokeBtn = document.createElement("button");
    revokeBtn.type = "button";
    revokeBtn.className = "ghost-btn";
    revokeBtn.textContent = "Revoke";
    revokeBtn.addEventListener("click", function () {
      ctx.drafts.revert(ctx.nameFieldPrefix + device.id);
      postJson(ctx.apiBase + "/revoke", { id: device.id }).then(ctx.refresh);
    });
    actions.appendChild(renameBtn);
    actions.appendChild(revokeBtn);
    if (ctx.onAuthorizedActions) ctx.onAuthorizedActions(actions, device);
  }

  function paintPostingBubble(ctx, device) {
    const bubble = ensureBubble(ctx, ctx.postingHost, device.id);
    ctx.paintMetrics(bubble, device, device.id);
    const input = bindNameInput(ctx, bubble, device.id, "");
    input.placeholder = "Name (optional)";
    const actions = bubble.querySelector(".plug-bubble-actions");
    if (actions.getAttribute("data-bound")) return;
    actions.setAttribute("data-bound", "1");
    const authBtn = document.createElement("button");
    authBtn.type = "button";
    authBtn.textContent = "Authorize";
    authBtn.addEventListener("click", function () {
      const name = input.value;
      postJson(ctx.apiBase + "/authorize", {
        id: device.id,
        name: name || undefined,
      }).then(function (body) {
        if (body.name) {
          ctx.drafts.confirm(ctx.nameFieldPrefix + device.id, body.name);
        } else {
          ctx.drafts.revert(ctx.nameFieldPrefix + device.id);
        }
        ctx.refresh();
      });
    });
    actions.appendChild(authBtn);
  }

  function applyListen(ctx, serverListen) {
    if (!ctx.listenBox) return;
    if (document.activeElement !== ctx.listenBox) {
      ctx.listenBox.checked = !!ctx.drafts.overlay(ctx.listenField, !!serverListen);
    }
  }

  function refreshAdmin(ctx) {
    if (global.WattcycleAuth && global.WattcycleAuth.guest) return;
    fetch(ctx.apiBase, { credentials: "same-origin", cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("unavailable");
        return res.json();
      })
      .then(function (body) {
        applyListen(ctx, !!body.listen);
        const authorized = body.authorized || [];
        if (ctx.authorizedHost) {
          const keep = authorized.map(function (device) {
            return device.id;
          });
          authorized.forEach(function (device) {
            paintAuthorizedBubble(ctx, device);
          });
          pruneHost(ctx, ctx.authorizedHost, keep, ctx.emptyAuthorized);
          const unknowns = (body.posting || []).filter(function (device) {
            return !device.authorized;
          });
          const postKeep = unknowns.map(function (device) {
            return device.id;
          });
          unknowns.forEach(function (device) {
            paintPostingBubble(ctx, device);
          });
          const emptyText =
            ctx.listenBox && ctx.drafts.overlay(ctx.listenField, !!ctx.listenBox.checked)
              ? ctx.emptyPostingOpen
              : ctx.emptyPostingClosed;
          pruneHost(ctx, ctx.postingHost, postKeep, emptyText);
        }
        ctx.afterRefresh(body);
      })
      .catch(function () {
        if (ctx.authorizedHost) {
          pruneHost(ctx, ctx.authorizedHost, [], ctx.unavailableText);
        }
        ctx.afterRefresh(null);
      });
  }

  function bindShellyAdmin(ctx, ids) {
    ctx.listenBox = document.getElementById(ids.listen);
    ctx.authorizedHost = document.getElementById(ids.authorized);
    ctx.postingHost = document.getElementById(ids.posting);
    if (!ctx.listenBox || !ctx.authorizedHost || !ctx.postingHost) return;
    if (!ctx.bound) {
      ctx.bound = true;
      ctx.listenBox.addEventListener("change", function () {
        ctx.drafts.beginEdit(ctx.listenField, !!ctx.listenBox.checked);
        postJson(ctx.apiBase + "/listen", { open: !!ctx.listenBox.checked })
          .then(function (body) {
            ctx.drafts.confirm(ctx.listenField, !!body.listen);
            ctx.refresh();
          })
          .catch(function () {
            ctx.drafts.revert(ctx.listenField);
            ctx.refresh();
          });
      });
    }
    ctx.refresh();
    if (ctx.timer) clearInterval(ctx.timer);
    ctx.timer = setInterval(ctx.refresh, 3000);
  }

  function createShellyDeviceAdmin(options) {
    const ctx = {
      drafts: new global.WattcycleDraftStore(),
      listenField: options.listenField,
      nameFieldPrefix: options.nameFieldPrefix,
      dataAttr: options.dataAttr,
      apiBase: options.apiBase,
      bubbleClass: options.bubbleClass || "plug-bubble",
      paintMetrics: options.paintMetrics,
      emptyAuthorized: options.emptyAuthorized,
      emptyPostingOpen: options.emptyPostingOpen,
      emptyPostingClosed: options.emptyPostingClosed,
      afterRefresh: options.afterRefresh || function () {},
      onAuthorizedActions: options.onAuthorizedActions,
      unavailableText: options.unavailableText || "API unavailable.",
      listenBox: null,
      authorizedHost: null,
      postingHost: null,
      timer: null,
      bound: false,
      refresh: null,
    };
    ctx.refresh = function () {
      refreshAdmin(ctx);
    };
    return {
      bind: function (ids) {
        bindShellyAdmin(ctx, ids);
      },
      refresh: ctx.refresh,
    };
  }

  global.WattcycleShellyDeviceAdmin = { create: createShellyDeviceAdmin };
})(window);
