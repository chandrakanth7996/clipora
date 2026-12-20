import { create } from 'zustand';
import type { AspectRatio, Clip, MediaAsset, Project } from '@/types/project';

interface EditorState {
  projectName: string;
  aspectRatio: AspectRatio;
  clips: Clip[];
  assets: MediaAsset[];
  selectedAssetId: string | null;
  importing: boolean;
  importError: string | null;

  setProjectName: (name: string) => void;
  setAspectRatio: (ratio: AspectRatio) => void;
  addAssets: (assets: MediaAsset[]) => void;
  removeAsset: (id: string) => void;
  selectAsset: (id: string | null) => void;
  setImporting: (importing: boolean) => void;
  setImportError: (message: string | null) => void;
}

export const initialProject: Project = {
  schemaVersion: 1,
  id: crypto.randomUUID(),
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
  assets: [],
  selectedAssetId: null,
  importing: false,
  importError: null,

  setProjectName: (projectName) => set({ projectName }),
  setAspectRatio: (aspectRatio) => set({ aspectRatio }),

  addAssets: (incoming) =>
    set((state) => {
      const assets = [...state.assets, ...incoming];
      return {
        assets,
        selectedAssetId: state.selectedAssetId ?? incoming[0]?.id ?? null,
      };
    }),

  removeAsset: (id) =>
    set((state) => {
      const target = state.assets.find((asset) => asset.id === id);
      if (target) URL.revokeObjectURL(target.objectUrl);

      const assets = state.assets.filter((asset) => asset.id !== id);
      const selectedAssetId =
        state.selectedAssetId === id
          ? (assets[0]?.id ?? null)
          : state.selectedAssetId;

      return { assets, selectedAssetId };
    }),

  selectAsset: (selectedAssetId) => set({ selectedAssetId }),
  setImporting: (importing) => set({ importing }),
  setImportError: (importError) => set({ importError }),
}));
