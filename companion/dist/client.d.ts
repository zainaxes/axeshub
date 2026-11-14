import type { StoredCredentials } from "./vault";
export declare class CompanionClient {
    private creds;
    private isRunning;
    private reconnectAttempts;
    private activeReq;
    constructor(creds: StoredCredentials);
    start(): Promise<void>;
    stop(): void;
    private connectionLoop;
    private fetchTicket;
    private connectOnce;
    private handleIncomingMessage;
    private postResponse;
}
