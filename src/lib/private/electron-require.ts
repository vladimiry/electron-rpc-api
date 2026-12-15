import {IpcMain, IpcRenderer} from "electron";

export function requireIpcMain(): IpcMain {
    return require("electron").ipcMain; // eslint-disable-line @typescript-eslint/no-require-imports
}

export function requireIpcRenderer(): IpcRenderer {
    return require("electron").ipcRenderer; // eslint-disable-line @typescript-eslint/no-require-imports
}
