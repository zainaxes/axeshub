"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const gui_server_js_1 = require("./gui-server.js");
const node_child_process_1 = require("node:child_process");
(0, gui_server_js_1.startCompanionGuiServer)((port) => {
    const url = `http://127.0.0.1:${port}`;
    console.log(`[Axes Agent Companion] GUI active at ${url}`);
    if (process.platform === "win32") {
        // Launch default browser window for the user
        (0, node_child_process_1.exec)(`start ${url}`);
    }
    else if (process.platform === "darwin") {
        (0, node_child_process_1.exec)(`open ${url}`);
    }
    else {
        (0, node_child_process_1.exec)(`xdg-open ${url}`);
    }
});
