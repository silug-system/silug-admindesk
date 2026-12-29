export type WindowAction = 'minimize' | 'maximize' | 'close'
export interface NativeWindow { minimize(): Promise<void>; toggleMaximize(): Promise<void>; close(): Promise<void> }
export function createWindowControls(native: NativeWindow | null) {
  return { available: !!native, async run(action: WindowAction) {
    if (!native) throw new Error('Native window controls are available in the desktop app.')
    if (action === 'minimize') await native.minimize()
    else if (action === 'maximize') await native.toggleMaximize()
    else await native.close()
  } }
}
