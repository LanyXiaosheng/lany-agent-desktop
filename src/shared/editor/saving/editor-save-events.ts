export const LANY_EDITOR_SAVE_DIRTY_FILES_EVENT = 'lany:editor-save-dirty-files'
export const LANY_EDITOR_PREPARE_HOT_EXIT_EVENT = 'lany:editor-prepare-hot-exit'

export type EditorSaveDirtyFilesDetail = {
  claim: () => void
  resolve: () => void
  reject: (message: string) => void
}

export type EditorPrepareHotExitDetail = EditorSaveDirtyFilesDetail
