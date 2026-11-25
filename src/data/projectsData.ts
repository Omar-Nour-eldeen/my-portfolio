export interface ApiEndpoint {
  method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  path: string;
  summary: string;
  authRequired: boolean;
}

export interface ProjectDocument {
  title: string;
  type: "pdf" | "image" | "link";
  fileUrl: string;
  description: string;
  fileSize?: string;
}

export const DIAGRAM_TYPE_GROUPS = [
  {
    label: "System & Architecture",
    options: [
      { value: "architecture", label: "Architecture" },
      { value: "system-context", label: "System Context" },
      { value: "microservices", label: "Microservices Architecture" },
      { value: "c4", label: "C4 Model" },
      { value: "cloud", label: "Cloud Architecture" },
      { value: "network", label: "Network Topology" },
      { value: "deployment", label: "Deployment Diagram" },
    ],
  },
  {
    label: "UML Structural",
    options: [
      { value: "class", label: "Class Diagram" },
      { value: "object", label: "Object Diagram" },
      { value: "component", label: "Component Diagram" },
      { value: "package", label: "Package Diagram" },
      { value: "composite-structure", label: "Composite Structure Diagram" },
      { value: "profile", label: "Profile Diagram" },
    ],
  },
  {
    label: "UML Behavioral",
    options: [
      { value: "use-case", label: "Use Case Diagram" },
      { value: "sequence", label: "Sequence Diagram" },
      { value: "activity", label: "Activity Diagram" },
      { value: "state-machine", label: "State Machine Diagram" },
      { value: "communication", label: "Communication Diagram" },
      { value: "interaction-overview", label: "Interaction Overview Diagram" },
      { value: "timing", label: "Timing Diagram" },
    ],
  },
  {
    label: "Data & Process Modeling",
    options: [
      { value: "erd", label: "ERD Diagram" },
      { value: "schema", label: "Database Schema" },
      { value: "dfd", label: "Data Flow Diagram (DFD)" },
      { value: "flowchart", label: "Flowchart" },
      { value: "bpmn", label: "BPMN / Business Process" },
    ],
  },
  {
    label: "DevOps, API & Security",
    options: [
      { value: "devops", label: "DevOps / CI-CD" },
      { value: "api-flow", label: "API / Request Flow" },
      { value: "auth-flow", label: "Auth / Security Flow" },
      { value: "user-flow", label: "User Flow / UX" },
      { value: "wireframe", label: "Wireframe / UI Flow" },
      { value: "other", label: "Other Diagram" },
    ],
  },
] as const;

export const DIAGRAM_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  DIAGRAM_TYPE_GROUPS.flatMap((group) => group.options.map((opt) => [opt.value, opt.label]))
);

export function formatDiagramTypeLabel(type: string): string {
  if (!type) return "Diagram";
  const mapped = DIAGRAM_TYPE_LABELS[type];
  if (mapped) {
    return mapped.toLowerCase().includes("diagram") ? mapped : `${mapped} Diagram`;
  }
  const formatted = type
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();
  return formatted.toLowerCase().includes("diagram") ? formatted : `${formatted} Diagram`;
}

export interface ProjectDiagram {
  title: string;
  type: string;
  imageUrl: string;
  description: string;
  highlights?: string[];
}

export interface ProjectFlowStep {
  step?: number;
  title: string;
  description: string;
  tech?: string;
}

export interface ProjectData {
  id: string;
  title: string;
  subtitle: string;
  category: "team" | "personal" | "freelance";
  categoryLabel: string;
  description: string;
  longDescription: string;
  image: string;
  gallery: string[];
  role: string;
  duration: string;
  status: string;
  technologies: string[];
  links: {
    live?: string;
    github?: string;
    docker?: string;
    swagger?: string;
    docs?: string;
  };
  documents: ProjectDocument[];
  diagrams: ProjectDiagram[];
  architecture: {
    pattern: string;
    overview: string;
    layers: { name: string; description: string; tech: string }[];
  };
  apiEndpoints: ApiEndpoint[];
  flow?: ProjectFlowStep[];
  dockerInfo?: {
    pullCommand: string;
    composeSnippet: string;
    containers: { name: string; image: string; port: string; status: string }[];
  };
  databaseSchema?: {
    dbEngine: string;
    tables: { name: string; description: string; columnsCount: number; relations: string }[];
    erdNotes: string;
  };
  keyFeatures: { title: string; description: string; tag?: string }[];
  highlights: string[];
}

// Strictly empty array - portfolio data is fetched directly from Supabase
export const projectsData: ProjectData[] = [];

export const getProjectById = (id: string): ProjectData | undefined => {
  return projectsData.find((p) => p.id === id);
};
