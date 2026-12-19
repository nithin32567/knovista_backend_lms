import { ProgramSectionBatch } from '../entities/ProgramSectionBatch';

export interface CreateBatchData {
  sectionId: number;
  batchName: string;
  tutorId?: number | null | undefined;
  qaId?: number | null | undefined;
  placementOfficerId?: number | null | undefined;
  startDate?: Date | null | undefined;
  endDate?: Date | null | undefined;
  createdBy: number;
  updatedBy: number;
}

export interface UpdateBatchData {
  batchName?: string | undefined;
  tutorId?: number | null | undefined;
  qaId?: number | null | undefined;
  placementOfficerId?: number | null | undefined;
  startDate?: Date | null | undefined;
  endDate?: Date | null | undefined;
  status?: string | undefined;
  updatedBy: number;
}

export interface IBatchRepository {
  findMany(sectionId?: number | undefined, status?: string | undefined): Promise<ProgramSectionBatch[]>;
  findById(id: number): Promise<ProgramSectionBatch | null>;
  create(data: CreateBatchData): Promise<ProgramSectionBatch>;
  update(id: number, data: UpdateBatchData): Promise<ProgramSectionBatch | null>;
}


export type BatchStaffAssignment = 'tutor' | 'qualityAnalyst' | 'placementOfficer';

export type BatchCatalogScope =
  | { type: 'all' }
  | { type: 'assigned'; staffId: number; assignment: BatchStaffAssignment }
  | { type: 'studentCreator'; staffId: number };

export interface BatchCatalogReference {
  id: number;
  code: string | null;
  name: string;
}

export interface BatchStaffContact {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  mobile_no: string | null;
}

export interface BatchCatalogEntry {
  batch: ProgramSectionBatch;
  program: BatchCatalogReference;
  section: BatchCatalogReference;
  tutor: BatchStaffContact | null;
  qualityAnalyst: BatchStaffContact | null;
  placementOfficer: BatchStaffContact | null;
  enrollmentCount: number;
}

export interface BatchCatalogFilters {
  status?: string | undefined;
  batchType?: string | undefined;
  tutorId?: number | undefined;
  qaId?: number | undefined;
  placementOfficerId?: number | undefined;
  programId?: number | undefined;
  sectionId?: number | undefined;
  name?: string | undefined;
  startDate?: Date | undefined;
  endDate?: Date | undefined;
}

export interface BatchCatalogPage {
  number: number;
  size: number;
}

export interface BatchCatalogResult {
  entries: BatchCatalogEntry[];
  total: number;
}

export interface BatchRosterEnrollment {
  id: number;
  student: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    mobile: string;
    status: string;
    loginStatus: string;
    loginStatusUpdatedAt: Date | null;
  } | null;
  status: string;
  selfPlaced: string | null;
  startDate: Date | null;
  endDate: Date | null;
  actualStartDate: Date | null;
  actualEndDate: Date | null;
  totalItems: number;
  completedItems: number;
  hasLockedModules: boolean;
}

export interface BatchRoster {
  entry: BatchCatalogEntry;
  enrollments: BatchRosterEnrollment[];
}

export interface CreateBatchCatalogData extends CreateBatchData {
  programId: number;
  batchType: string;
  configuredInternCount: number;
  status: 'Active' | 'Inactive';
}

export interface UpdateBatchCatalogData extends UpdateBatchData {
  programId?: number | undefined;
  sectionId?: number | undefined;
  batchType?: string | undefined;
  configuredInternCount?: number | undefined;
}

export interface IBatchCatalogRepository {
  listCatalog(scope: BatchCatalogScope, filters: BatchCatalogFilters, page?: BatchCatalogPage): Promise<BatchCatalogResult>;
  findCatalogById(id: number, scope: BatchCatalogScope): Promise<BatchCatalogEntry | null>;
  createCatalog(data: CreateBatchCatalogData): Promise<BatchCatalogEntry>;
  updateCatalog(
    id: number,
    scope: BatchCatalogScope,
    prepare: (current: Pick<BatchCatalogEntry, 'batch' | 'program'>) => UpdateBatchCatalogData,
  ): Promise<BatchCatalogEntry | null>;
  deleteCatalog(id: number, staffId: number): Promise<boolean>;
  findRoster(id: number, scope: BatchCatalogScope): Promise<BatchRoster | null>;
}
