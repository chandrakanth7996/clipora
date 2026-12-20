import { create } from 'zustand';
import type { AspectRatio, Clip, Project } from '@/types/project';

interface EditorState {
  projectName: string;
  aspectRatio: AspectRatio;
  clips: Clip[];
  setProjectName: (name: string) => void;
  setAspectRatio: (ratio: AspectRatio) => void;
}

function newProjectId(): string {
  return crypto.randomUUID();
}

export const initialProject: Project = {
  schemaVersion: 1,
  id: newProjectId(),
  name: 'Untitled project',
  aspectRatio: '16:9',
  clips: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const useEditorStore = create<EditorState>((set) => ({
  projectName: initialProject.name,
  aspectRatio: initialProject.aspectRatio,
  clips: initialProject.clips,
  setProjectName: (name) => set({ projectName: name }),
  setAspectRatio: (aspectRatio) => set({ aspectRatio }),
}));
