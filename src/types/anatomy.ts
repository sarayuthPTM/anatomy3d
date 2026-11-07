export type BodySystem = 
  | 'skeletal'      // ระบบโครงกระดูก
  | 'internal'      // ระบบอวัยวะภายใน
  | 'muscular'      // ระบบกล้ามเนื้อ
  | 'circulatory'   // ระบบไหลเวียนโลหิต
  | 'nervous'       // ระบบประสาท
  | 'integumentary'; // ผิวหนัง/รูปทรงโปร่งแสง

export type Gender = 'male' | 'female';

export interface AnatomicalPart {
  id: string;
  nameTh: string;
  nameEn: string;
  specificNameEn?: string; // ชื่อโครงสร้างย่อยเฉพาะจุดจาก Z-Anatomy / NIH HRA (เช่น Left Ovary, Superior lobe of right lung)
  ta2Latin?: string;       // ชื่อภาษาละตินทางการแพทย์ตามมาตรฐาน Terminologia Anatomica (TA2)
  hierarchyPath?: string[]; // ลำดับชั้นทางกายวิภาคศาสตร์
  system: BodySystem;
  subsystem?: string;
  gender?: Gender; // หากระบุ จะเป็นอวัยวะจำเพาะเพศชายหรือเพศหญิง
  categoryTh: string;
  categoryEn: string;
  position: [number, number, number]; // Center position [x, y, z] in 3D world
  cameraTarget?: [number, number, number];
  cameraDistance?: number;
  descriptionTh: string;
  descriptionEn: string;
  functionsTh: string[];
  functionsEn: string[];
  clinicalSignificanceTh: string;
  funFactTh: string;
  relatedOrganIds?: string[];
}

export interface SystemLayerState {
  visible: boolean;
  opacity: number; // 0.0 - 1.0
  color: string;
  nameTh: string;
  nameEn: string;
  icon: string;
}

export type SystemLayerMap = Record<BodySystem, SystemLayerState>;

export interface CameraPreset {
  id: string;
  nameTh: string;
  nameEn: string;
  target: [number, number, number];
  position: [number, number, number];
  icon: string;
}

export interface QuizQuestion {
  id: string;
  questionTh: string;
  targetOrganId: string;
  optionsTh: { id: string; label: string }[];
  explanationTh: string;
  funFactTh?: string;
}
