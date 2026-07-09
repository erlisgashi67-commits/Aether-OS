"use client"

import * as React from "react"
import { useOS, ACCENTS } from "@/lib/os/store"
import { cn } from "@/lib/utils"
import type { AppProps } from "@/lib/os/types"

type Op = "+" | "-" | "×" | "÷"

function CalcButton({
  children,
  onClick,
  variant = "num",
  wide,
}: {
  children: React.ReactNode
  onClick: () => void
  variant?: "num" | "op" | "fn" | "eq"
  wide?: boolean
}) {
  const accent = useOS((s) => s.accent)
  const ac = ACCENTS[accent]
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center justify-center rounded-xl text-lg font-medium transition-all active:scale-95",
        wide ? "col-span-2" : "",
        variant === "num" && "bg-foreground/5 text-foreground hover:bg-foreground/10",
        variant === "fn" && "bg-foreground/10 text-foreground hover:bg-foreground/15",
        (variant === "op" || variant === "eq") && "text-white shadow-lg",
      )}
      style={
        variant === "op" || variant === "eq"
          ? { background: `linear-gradient(135deg, ${ac.from}, ${ac.to})` }
          : undefined
      }
    >
      {children}
    </button>
  )
}

export function Calculator(_: AppProps) {
  const [display, setDisplay] = React.useState("0")
  const [prev, setPrev] = React.useState<number | null>(null)
  const [op, setOp] = React.useState<Op | null>(null)
  const [fresh, setFresh] = React.useState(true)
  const [history, setHistory] = React.useState<string[]>([])

  const inputDigit = (d: string) => {
    if (fresh) {
      setDisplay(d === "." ? "0." : d)
      setFresh(false)
    } else {
      if (d === "." && display.includes(".")) return
      setDisplay(display.length > 14 ? display : display === "0" && d !== "." ? d : display + d)
    }
  }

  const compute = (a: number, b: number, o: Op) => {
    switch (o) {
      case "+": return a + b
      case "-": return a - b
      case "×": return a * b
      case "÷": return b === 0 ? NaN : a / b
    }
  }

  const chooseOp = (o: Op) => {
    const cur = parseFloat(display)
    if (prev !== null && op && !fresh) {
      const r = compute(prev, cur, op)
      setPrev(r)
      setDisplay(fmt(r))
      setHistory((h) => [`${fmt(prev)} ${op} ${fmt(cur)} = ${fmt(r)}`, ...h].slice(0, 20))
    } else {
      setPrev(cur)
    }
    setOp(o)
    setFresh(true)
  }

  const equals = () => {
    if (op === null || prev === null) return
    const cur = parseFloat(display)
    const r = compute(prev, cur, op)
    setHistory((h) => [`${fmt(prev)} ${op} ${fmt(cur)} = ${fmt(r)}`, ...h].slice(0, 20))
    setDisplay(fmt(r))
    setPrev(null)
    setOp(null)
    setFresh(true)
  }

  const clearAll = () => {
    setDisplay("0")
    setPrev(null)
    setOp(null)
    setFresh(true)
  }
  const negate = () => setDisplay((d) => fmt(parseFloat(d) * -1))
  const percent = () => setDisplay((d) => fmt(parseFloat(d) / 100))
  const backspace = () => {
    if (fresh) return
    setDisplay((d) => (d.length <= 1 ? "0" : d.slice(0, -1)))
  }

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key
      if (/[0-9]/.test(k)) inputDigit(k)
      else if (k === ".") inputDigit(".")
      else if (k === "+") chooseOp("+")
      else if (k === "-") chooseOp("-")
      else if (k === "*") chooseOp("×")
      else if (k === "/") { e.preventDefault(); chooseOp("÷") }
      else if (k === "Enter" || k === "=") { e.preventDefault(); equals() }
      else if (k === "Backspace") backspace()
      else if (k === "Escape") clearAll()
      else if (k === "%") percent()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  return (
    <div className="flex h-full flex-col bg-card">
      <div className="flex flex-1 flex-col justify-end gap-1 p-4">
        <div className="os-scroll max-h-20 overflow-y-auto text-right text-[11px] text-muted-foreground/70">
          {history.slice(0, 4).map((h, i) => (
            <div key={i} className="tabular-nums">{h}</div>
          ))}
        </div>
        <div className="truncate text-right text-4xl font-light tabular-nums">{display}</div>
        {op && prev !== null && (
          <div className="text-right text-xs text-muted-foreground">{fmt(prev)} {op}</div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 p-3">
        <CalcButton variant="fn" onClick={clearAll}>AC</CalcButton>
        <CalcButton variant="fn" onClick={negate}>±</CalcButton>
        <CalcButton variant="fn" onClick={percent}>%</CalcButton>
        <CalcButton variant="op" onClick={() => chooseOp("÷")}>÷</CalcButton>

        <CalcButton onClick={() => inputDigit("7")}>7</CalcButton>
        <CalcButton onClick={() => inputDigit("8")}>8</CalcButton>
        <CalcButton onClick={() => inputDigit("9")}>9</CalcButton>
        <CalcButton variant="op" onClick={() => chooseOp("×")}>×</CalcButton>

        <CalcButton onClick={() => inputDigit("4")}>4</CalcButton>
        <CalcButton onClick={() => inputDigit("5")}>5</CalcButton>
        <CalcButton onClick={() => inputDigit("6")}>6</CalcButton>
        <CalcButton variant="op" onClick={() => chooseOp("-")}>−</CalcButton>

        <CalcButton onClick={() => inputDigit("1")}>1</CalcButton>
        <CalcButton onClick={() => inputDigit("2")}>2</CalcButton>
        <CalcButton onClick={() => inputDigit("3")}>3</CalcButton>
        <CalcButton variant="op" onClick={() => chooseOp("+")}>+</CalcButton>

        <CalcButton onClick={() => inputDigit("0")} wide>0</CalcButton>
        <CalcButton onClick={() => inputDigit(".")}>.</CalcButton>
        <CalcButton variant="eq" onClick={equals}>=</CalcButton>
      </div>
    </div>
  )
}

function fmt(n: number) {
  if (!isFinite(n)) return "Error"
  if (Number.isInteger(n)) return String(n)
  return parseFloat(n.toFixed(10)).toString()
}
