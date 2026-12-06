"use client"

import { useEffect, useState } from "react"
import type { Gift, GiftSkip, Person, GiftOccasion } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Check, Lightbulb, Plus, X } from "lucide-react"
import { useLanguage } from "@/lib/language-context"
import { t } from "@/lib/translations"

interface ShoppingChecklistProps {
  people: Person[]
  gifts: Gift[]
  onBack: () => void
  onGiftCreated: (gift: Gift) => void
  onGiftUpdated: (gift: Gift) => void
}

// Eldre data kan ha engelske verdier ("christmas" osv.), så vi normaliserer før sammenligning
const normalizeOccasion = (occasion: string): GiftOccasion => {
  if (occasion === "christmas") return "jul"
  if (occasion === "birthday") return "bursdag"
  if (occasion === "other") return "annet"
  return occasion as GiftOccasion
}

export function ShoppingChecklist({ people, gifts, onBack, onGiftCreated, onGiftUpdated }: ShoppingChecklistProps) {
  const { language } = useLanguage()
  const currentYear = new Date().getFullYear()

  const [occasion, setOccasion] = useState<GiftOccasion>("jul")
  const [occasionCustom, setOccasionCustom] = useState("")
  const [year, setYear] = useState(currentYear)
  const [newTitles, setNewTitles] = useState<Record<string, string>>({})
  const [busyPersonId, setBusyPersonId] = useState<string | null>(null)
  const [skips, setSkips] = useState<GiftSkip[]>([])

  useEffect(() => {
    fetch("/api/skips")
      .then((res) => (res.ok ? res.json() : []))
      .then(setSkips)
      .catch(() => setSkips([]))
  }, [])

  const years = [currentYear + 1, currentYear, currentYear - 1, currentYear - 2]

  // Skips lagres med occasion_custom i små bokstaver ('' når ikke 'annet')
  const skipKey = occasion === "annet" ? occasionCustom.trim().toLowerCase() : ""
  const findSkip = (personId: string) =>
    skips.find(
      (s) =>
        s.person_id === personId &&
        s.year === year &&
        normalizeOccasion(s.occasion) === occasion &&
        (s.occasion_custom || "") === skipKey,
    )

  const matchesSelection = (gift: Gift) => {
    if (gift.is_idea || gift.year !== year) return false
    if (normalizeOccasion(gift.occasion) !== occasion) return false
    if (occasion === "annet" && occasionCustom.trim()) {
      return (gift.occasion_custom || "").trim().toLowerCase() === occasionCustom.trim().toLowerCase()
    }
    return true
  }

  const sortedPeople = [...people].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  const rows = sortedPeople.map((person) => ({
    person,
    bought: gifts.filter((g) => g.person_id === person.id && matchesSelection(g)),
    ideas: gifts.filter((g) => g.person_id === person.id && g.is_idea),
    skip: findSkip(person.id),
  }))
  // Kjøpt gave vinner over "ingen gave" hvis begge finnes
  const done = rows.filter((r) => r.bought.length > 0)
  const skipped = rows.filter((r) => r.bought.length === 0 && r.skip)
  const remaining = rows.filter((r) => r.bought.length === 0 && !r.skip)
  const giftTotal = rows.length - skipped.length

  const occasionPayload = {
    occasion,
    occasion_custom: occasion === "annet" ? occasionCustom.trim() || null : null,
    year,
  }

  const buyIdea = async (idea: Gift) => {
    setBusyPersonId(idea.person_id)
    const res = await fetch(`/api/gifts/${idea.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...occasionPayload, is_idea: false, description: idea.description }),
    })
    if (res.ok) onGiftUpdated(await res.json())
    setBusyPersonId(null)
  }

  const buyNew = async (personId: string) => {
    const title = (newTitles[personId] || "").trim() || t("checklist.defaultTitle", language)
    setBusyPersonId(personId)
    const res = await fetch("/api/gifts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...occasionPayload, person_id: personId, title, is_idea: false }),
    })
    if (res.ok) {
      onGiftCreated(await res.json())
      setNewTitles((prev) => ({ ...prev, [personId]: "" }))
    }
    setBusyPersonId(null)
  }

  const skipPerson = async (personId: string) => {
    setBusyPersonId(personId)
    const res = await fetch("/api/skips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ person_id: personId, occasion, occasion_custom: skipKey, year }),
    })
    if (res.ok) {
      const skip: GiftSkip = await res.json()
      setSkips((prev) => [...prev.filter((s) => s.id !== skip.id), skip])
    }
    setBusyPersonId(null)
  }

  const unskip = async (skip: GiftSkip) => {
    setBusyPersonId(skip.person_id)
    const res = await fetch(`/api/skips?id=${encodeURIComponent(skip.id)}`, { method: "DELETE" })
    if (res.ok) setSkips((prev) => prev.filter((s) => s.id !== skip.id))
    setBusyPersonId(null)
  }

  const occasionLabel =
    occasion === "jul"
      ? t("tracker.christmas", language)
      : occasion === "bursdag"
        ? t("tracker.birthday", language)
        : occasionCustom.trim() || t("tracker.other", language)

  const cardClass = "bg-gradient-to-br from-[#FDF8F0]/80 to-[#F5EBD7]/80 border-[#C9A227]/30 backdrop-blur-sm"
  const selectItemClass = "text-[#5C4A1F] hover:bg-[#F5EBD7] focus:bg-[#F5EBD7] focus:text-[#5C4A1F]"

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={onBack}
          className="border-[#C9A227] text-[#5C4A1F] hover:bg-[#F5EBD7]"
        >
          <ArrowLeft className="w-4 h-4 mr-1" />
          {t("tracker.back", language)}
        </Button>
        <h2 className="text-lg font-semibold text-white flex-1">
          {t("checklist.title", language)}: {occasionLabel} {year}
        </h2>
      </div>

      {/* Valg av anledning og år */}
      <Card className={cardClass}>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[160px]">
              <Label className="text-sm font-medium text-[#5C4A1F] mb-1.5 block">{t("tracker.occasion", language)}</Label>
              <Select value={occasion} onValueChange={(v) => setOccasion(v as GiftOccasion)}>
                <SelectTrigger className="w-full h-10 bg-white border-[#C9A227] text-[#5C4A1F]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white border-[#C9A227] text-[#5C4A1F]">
                  <SelectItem value="jul" className={selectItemClass}>
                    {t("tracker.christmas", language)}
                  </SelectItem>
                  <SelectItem value="bursdag" className={selectItemClass}>
                    {t("tracker.birthday", language)}
                  </SelectItem>
                  <SelectItem value="annet" className={selectItemClass}>
                    {t("tracker.other", language)}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {occasion === "annet" && (
              <div className="flex-1 min-w-[160px]">
                <Label className="text-sm font-medium text-[#5C4A1F] mb-1.5 block">
                  {t("tracker.specifyOccasion", language)}
                </Label>
                <Input
                  value={occasionCustom}
                  onChange={(e) => setOccasionCustom(e.target.value)}
                  placeholder={t("tracker.occasionPlaceholder", language)}
                  className="h-10 bg-white border-[#C9A227]"
                />
              </div>
            )}
            <div className="flex-1 min-w-[120px]">
              <Label className="text-sm font-medium text-[#5C4A1F] mb-1.5 block">{t("tracker.year", language)}</Label>
              <Select value={year.toString()} onValueChange={(v) => setYear(Number.parseInt(v))}>
                <SelectTrigger className="w-full h-10 bg-white border-[#C9A227] text-[#5C4A1F]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white border-[#C9A227] text-[#5C4A1F]">
                  {years.map((y) => (
                    <SelectItem key={y} value={y.toString()} className={selectItemClass}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <p className="mt-3 text-sm text-[#5C4A1F]">
            {done.length} {t("tracker.of", language)} {giftTotal} {t("checklist.doneCount", language)}
          </p>
        </CardContent>
      </Card>

      {/* Gjenstår */}
      <Card className={cardClass}>
        <CardContent className="p-4 space-y-3">
          <h3 className="text-lg font-semibold text-[#5C4A1F] font-serif">
            {t("checklist.remaining", language)} ({remaining.length})
          </h3>
          {rows.length === 0 ? (
            <p className="text-muted-foreground">{t("tracker.noPeopleYet", language)}</p>
          ) : remaining.length === 0 ? (
            <p className="text-[#5C4A1F]">{t("checklist.allDone", language)}</p>
          ) : (
            remaining.map(({ person, ideas }) => (
              <div key={person.id} className="rounded-lg border border-[#C9A227]/40 bg-white/70 p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="h-5 w-5 rounded border-2 border-[#8B6914] flex-shrink-0" />
                  <span className="font-medium text-lg text-[#5C4A1F] flex-1">{person.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 flex-shrink-0 text-[#8B6914]/70 hover:text-[#5C4A1F] hover:bg-[#F5EBD7]"
                    disabled={busyPersonId === person.id}
                    onClick={() => skipPerson(person.id)}
                    title={t("checklist.skip", language)}
                    aria-label={`${t("checklist.skip", language)}: ${person.name}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                {ideas.length > 0 ? (
                  <div className="pl-7 space-y-1">
                    {ideas.map((idea) => (
                      <div key={idea.id} className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-1.5">
                          <Lightbulb className="h-4 w-4 text-[#8B6914] flex-shrink-0" />
                          <span className="text-[#5C4A1F]">{idea.title}</span>
                          {idea.description && (
                            <span className="text-sm text-muted-foreground truncate">- {idea.description}</span>
                          )}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 flex-shrink-0 border-[#C9A227] text-[#5C4A1F] bg-transparent"
                          disabled={busyPersonId === person.id}
                          onClick={() => buyIdea(idea)}
                        >
                          <Check className="h-3.5 w-3.5 mr-1" />
                          {t("checklist.bought", language)}
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="pl-7 text-sm text-muted-foreground">{t("checklist.noIdeas", language)}</p>
                )}

                <div className="pl-7 flex gap-2">
                  <Input
                    value={newTitles[person.id] || ""}
                    onChange={(e) => setNewTitles((prev) => ({ ...prev, [person.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        buyNew(person.id)
                      }
                    }}
                    placeholder={t("checklist.somethingElse", language)}
                    className="h-8 bg-white border-[#C9A227]/60"
                  />
                  <Button
                    size="sm"
                    className="h-8 flex-shrink-0 bg-[#8B6914] hover:bg-[#6B5210] text-white"
                    disabled={busyPersonId === person.id}
                    onClick={() => buyNew(person.id)}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    {t("checklist.bought", language)}
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Ferdig */}
      {done.length > 0 && (
        <Card className={cardClass}>
          <CardContent className="p-4 space-y-2">
            <h3 className="text-lg font-semibold text-[#5C4A1F] font-serif">
              {t("checklist.done", language)} ({done.length})
            </h3>
            {done.map(({ person, bought }) => (
              <div key={person.id} className="flex items-start gap-2 py-1">
                <span className="h-5 w-5 rounded bg-[#C9A227] flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Check className="h-3.5 w-3.5 text-white" />
                </span>
                <div className="min-w-0">
                  <span className="font-medium text-[#5C4A1F] line-through decoration-[#8B6914]/50">{person.name}</span>
                  <span className="text-sm text-muted-foreground ml-2">{bought.map((g) => g.title).join(", ")}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Ingen gave denne gangen – trykk for å angre */}
      {skipped.length > 0 && (
        <Card className={cardClass}>
          <CardContent className="p-4 space-y-1">
            <h3 className="text-lg font-semibold text-[#5C4A1F] font-serif">
              {t("checklist.skipped", language)} ({skipped.length})
            </h3>
            <div className="flex flex-wrap gap-2 pt-1">
              {skipped.map(({ person, skip }) => (
                <button
                  key={person.id}
                  type="button"
                  disabled={busyPersonId === person.id}
                  onClick={() => skip && unskip(skip)}
                  title={t("checklist.undoSkip", language)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A227]/40 bg-white/50 px-3 py-1 text-sm text-[#5C4A1F]/60 hover:bg-white hover:text-[#5C4A1F] disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" />
                  {person.name}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
