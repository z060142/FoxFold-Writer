import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useAppStore } from '@/store/useAppStore'
import { getSettings, updateSettings } from '@/db/repositories'
import { setLanguage } from '@/i18n'
import { clearAll, runSeed } from '@/db/seed'
import type { AppSettings, Language } from '@/domain/types'

export function SettingsModal() {
  const { t } = useTranslation()
  const open = useAppStore((s) => s.settingsOpen)
  const setOpen = useAppStore((s) => s.setSettingsOpen)
  const setStatus = useAppStore((s) => s.setStatus)

  const [draft, setDraft] = useState<AppSettings | null>(null)

  useEffect(() => {
    if (!open) return
    void getSettings().then(setDraft)
  }, [open])

  if (!draft) {
    return (
      <Modal open={open} onOpenChange={setOpen} title={t('settings.title')}>
        <div className="text-sm text-neutral-400">{t('common.loading')}</div>
      </Modal>
    )
  }

  async function onSave() {
    if (!draft) return
    const next = await updateSettings({
      language: draft.language,
      ai: draft.ai,
    })
    setLanguage(next.language)
    setStatus('✔ settings saved')
    setOpen(false)
  }

  async function onReseed() {
    if (
      !window.confirm(
        'This clears ALL data (entries, nodes, drafts, regions, proposals) and reloads demo. Continue?',
      )
    )
      return
    await clearAll()
    await runSeed()
    setStatus('✔ demo data reloaded')
    setOpen(false)
  }

  return (
    <Modal open={open} onOpenChange={setOpen} title={t('settings.title')}>
      <div className="space-y-4">
        <div>
          <label className="label">{t('settings.language')}</label>
          <select
            className="input mt-1"
            value={draft.language}
            onChange={(e) =>
              setDraft({ ...draft, language: e.target.value as Language })
            }
          >
            <option value="zh-TW">繁體中文</option>
            <option value="en">English</option>
          </select>
        </div>

        <fieldset className="border border-neutral-800 rounded-md p-3">
          <legend className="text-xs uppercase tracking-wide text-neutral-400 px-1">
            {t('settings.ai.title')}
          </legend>
          <div className="space-y-2">
            <div>
              <label className="label">{t('settings.ai.baseURL')}</label>
              <input
                className="input mt-1"
                value={draft.ai.baseURL}
                onChange={(e) =>
                  setDraft({ ...draft, ai: { ...draft.ai, baseURL: e.target.value } })
                }
              />
              <div className="text-xs text-neutral-500 mt-1">{t('settings.ai.baseURLHint')}</div>
            </div>
            <div>
              <label className="label">{t('settings.ai.apiKey')}</label>
              <input
                type="password"
                className="input mt-1 font-mono"
                value={draft.ai.apiKey}
                onChange={(e) =>
                  setDraft({ ...draft, ai: { ...draft.ai, apiKey: e.target.value } })
                }
              />
              <div className="text-xs text-neutral-500 mt-1">{t('settings.ai.apiKeyHint')}</div>
            </div>
            <div>
              <label className="label">{t('settings.ai.model')}</label>
              <input
                className="input mt-1 font-mono"
                value={draft.ai.model}
                onChange={(e) =>
                  setDraft({ ...draft, ai: { ...draft.ai, model: e.target.value } })
                }
              />
              <div className="text-xs text-neutral-500 mt-1">{t('settings.ai.modelHint')}</div>
            </div>
          </div>
        </fieldset>

        <fieldset className="border border-red-900/40 rounded-md p-3">
          <legend className="text-xs uppercase tracking-wide text-red-400 px-1">
            {t('settings.danger')}
          </legend>
          <Button variant="danger" size="sm" onClick={() => void onReseed()}>
            {t('settings.reseed')}
          </Button>
        </fieldset>

        <div className="flex justify-end gap-2 pt-2">
          <Button onClick={() => setOpen(false)}>{t('settings.cancel')}</Button>
          <Button variant="primary" onClick={() => void onSave()}>
            {t('settings.save')}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
