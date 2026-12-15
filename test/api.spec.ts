import anyTest, { TestFn } from "ava";
import Module from "node:module";
import type * as PM from "lib/private/model";
import type { ScanService } from "lib";
import * as sinon from "sinon";

const test = anyTest as TestFn<TestContext>;

let activeMocks: PM.Unpacked<ReturnType<typeof buildMocks>> | undefined;
let realPubsubToRpcApi: PM.Any;

const origLoad = (Module as PM.Any)._load;
(Module as PM.Any)._load = function(...args: PM.Any[]) {
    const [request] = args;
    if (activeMocks) {
        if (request === "electron") {
            const m = activeMocks._mockData["lib/private/electron-require"];
            return {
                ipcMain: m.requireIpcMain,
                ipcRenderer: m.requireIpcRenderer,
            };
        }
        if (typeof request === "string" && request.includes("electron-require")) {
            return {
                requireIpcMain: () => activeMocks!._mockData["lib/private/electron-require"].requireIpcMain,
                requireIpcRenderer: () => activeMocks!._mockData["lib/private/electron-require"].requireIpcRenderer,
            };
        }
        if (request === "pubsub-to-rpc-api") {
            if (!realPubsubToRpcApi) {
                realPubsubToRpcApi = origLoad.apply(this, args);
            }
            return {
                ...realPubsubToRpcApi,
                createService: (...serviceArgs: PM.Any[]) => activeMocks!._mockData["pubsub-to-rpc-api"].createService(...serviceArgs),
            };
        }
    }
    return origLoad.apply(this, args);
};

test.beforeEach(async (t) => {
    activeMocks = await buildMocks();
    t.context.mocks = activeMocks;
});

test.afterEach(() => {
    activeMocks = undefined;
    sinon.restore();
});

test.serial("createIpcMainApiService", async (t) => {
    const {ActionType, createIpcMainApiService: createIpcMainApiServiceMocked} = await import("lib");
    const apiDefinition = {
        stringToNumber: ActionType.Promise<[string], number>(),
    };
    const apiService = createIpcMainApiServiceMocked({
        channel: "ch1",
        apiDefinition,
    });
    const actions: ScanService<typeof apiService>["ApiImpl"] = {
        stringToNumber: async (input) => Number(input),
    };
    const registerSpy = sinon.spy(apiService, "register");
    const createServiceSpy = t.context.mocks._mockData["pubsub-to-rpc-api"].createService;
    const {requireIpcMain: ipcMain, requireIpcRenderer: ipcRenderer} = t.context.mocks._mockData["lib/private/electron-require"];

    // register
    t.true(registerSpy.notCalled);
    apiService.register(actions);
    t.is(1, registerSpy.callCount);
    t.true((registerSpy.calledWith as PM.Any)(actions));
    t.true(ipcMain.on.bind.calledWithExactly(ipcMain));
    t.true(ipcMain.emit.bind.calledWithExactly(ipcMain));
    t.true(ipcMain.removeListener.bind.calledWithExactly(ipcMain));

    // register with custom ipcMain
    const {requireIpcMain: ipcMainOption} = createElectronRequireMock();
    apiService.register(actions, {ipcMain: ipcMainOption} as PM.Any);
    t.is(2, registerSpy.callCount);
    t.true(ipcMainOption.on.bind.calledWithExactly(ipcMainOption));
    t.true(ipcMainOption.emit.bind.calledWithExactly(ipcMainOption));
    t.true(ipcMainOption.removeListener.bind.calledWithExactly(ipcMainOption));

    // should be called after "register" got called
    const callerSpy = sinon.spy(createServiceSpy.returnValues[0], "caller");

    // client
    t.true(callerSpy.notCalled);
    apiService.client();
    t.is(1, callerSpy.callCount);
    t.true(ipcRenderer.removeListener.bind.calledWithExactly(ipcRenderer));
    t.true(ipcRenderer.send.bind.calledWithExactly(ipcRenderer));

    // client with custom ipcRenderer
    const {requireIpcRenderer: ipcRendererOption} = createElectronRequireMock();
    apiService.client({ipcRenderer: ipcRendererOption} as PM.Any);
    t.is(2, callerSpy.callCount);
    t.true(ipcRendererOption.removeListener.bind.calledWithExactly(ipcRendererOption));
    t.true(ipcRendererOption.send.bind.calledWithExactly(ipcRendererOption));
});

test.serial("createWebViewApiService", async (t) => {
    const {ActionType, createWebViewApiService: createWebViewApiServiceMocked} = await import("lib");
    const apiDefinition = {
        stringToNumber: ActionType.Promise<[string], number>(),
    };
    const apiService = createWebViewApiServiceMocked({
        channel: "ch1",
        apiDefinition,
    });
    const actions: ScanService<typeof apiService>["ApiImpl"] = {
        stringToNumber: async (input) => Number(input),
    };
    const registerSpy = sinon.spy(apiService, "register");
    const createServiceSpy = t.context.mocks._mockData["pubsub-to-rpc-api"].createService;
    const {requireIpcRenderer: ipcRenderer} = t.context.mocks._mockData["lib/private/electron-require"];
    const {webView} = t.context.mocks._mockData;

    // register
    t.true(registerSpy.notCalled);
    t.true(ipcRenderer.on.bind.notCalled);
    t.true(ipcRenderer.removeListener.bind.notCalled);
    t.true(ipcRenderer.sendToHost.bind.notCalled);
    apiService.register(actions);
    t.is(1, registerSpy.callCount);
    t.true((registerSpy.calledWithExactly as PM.Any)(actions));
    t.true(ipcRenderer.on.bind.calledWithExactly(ipcRenderer));
    t.true(ipcRenderer.removeListener.bind.calledWithExactly(ipcRenderer));
    t.true(ipcRenderer.sendToHost.bind.calledWithExactly(ipcRenderer));

    // register with custom ipcRenderer
    const {requireIpcRenderer: ipcRendererOption} = createElectronRequireMock();
    apiService.register(actions, {ipcRenderer: ipcRendererOption} as PM.Any);
    t.is(2, registerSpy.callCount);
    t.true(ipcRendererOption.removeListener.bind.calledWithExactly(ipcRendererOption));

    // should be called after "register" got called
    const callerSpy = sinon.spy(createServiceSpy.returnValues[0], "caller");

    // client
    t.true(callerSpy.notCalled);
    apiService.client(webView as PM.Any);
    t.is(1, callerSpy.callCount);
    // t.true(webView.send.bind.calledWithExactly(webView));
});

interface TestContext {
    mocks: PM.Unpacked<ReturnType<typeof buildMocks>>;
}

function emptyFn() {}

function createElectronRequireMock() {
    const constructBindStub = () => ({bind: sinon.stub().returns(emptyFn)});

    return {
        requireIpcMain: {
            on: constructBindStub(),
            emit: constructBindStub(),
            removeListener: constructBindStub(),
        },
        requireIpcRenderer: {
            on: constructBindStub(),
            removeListener: constructBindStub(),
            send: constructBindStub(),
            sendToHost: constructBindStub(),
        },
    };
}

async function buildMocks() {
    const constructBindStub = () => ({bind: sinon.stub().returns(emptyFn)});

    if (!realPubsubToRpcApi) {
        realPubsubToRpcApi = {...await import("pubsub-to-rpc-api")};
    }
    const createServiceSpy = sinon.spy(realPubsubToRpcApi, "createService");

    const _mockData = {
        "lib/private/electron-require": createElectronRequireMock(),
        "pubsub-to-rpc-api": {
            createService: createServiceSpy,
        },
        "webView": {
            addEventListener: constructBindStub(),
            removeEventListener: constructBindStub(),
            send: constructBindStub(),
            isConnected: true,
        },
    };

    return {_mockData};
}
