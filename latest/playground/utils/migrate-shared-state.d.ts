interface SharedStateFiles {
    importMapCode?: string;
    cssCode?: string;
}
interface SharedStateFileMap {
    'import-map.json'?: {
        code: string;
    };
    'src/index.css'?: {
        code: string;
    };
}
export declare function migrateSharedStateFiles(files: SharedStateFiles): SharedStateFiles;
export declare function applySharedStateMigration(files: SharedStateFileMap): string | undefined;
export {};
