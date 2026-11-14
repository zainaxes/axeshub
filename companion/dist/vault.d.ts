export interface StoredCredentials {
    deviceId: string;
    deviceName: string;
    storeId: string;
    accessToken: string;
    refreshToken: string;
    privateKey: string;
    publicKey: string;
    workspacePath: string;
    serverUrl: string;
}
export declare function saveVaultCredentials(creds: StoredCredentials): void;
export declare function loadVaultCredentials(): StoredCredentials | null;
export declare function clearVaultCredentials(): void;
