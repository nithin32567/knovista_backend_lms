export interface IPosterFileStorage {
  deleteFile(storedPath: string | null | undefined): Promise<void>;
}

