import { describe, expect, test } from "bun:test"
import {
  cpuPercent,
  gradientAt,
  humanKB,
  memText,
  parseCpuStat,
  parseMeminfo,
  parsePidStat,
  pickTopCpu,
  pickTopMem,
  pctText,
} from "../lib"

// Valores do /proc/stat: user nice system idle iowait irq softirq steal
const STAT = (idle: number, busy: number) =>
  `cpu  ${busy} 0 0 ${idle} 0 0 0 0 0 0\ncpu0 1 2 3 4 5 6 7 8 9 10\n`

describe("parseCpuStat", () => {
  test("soma user..steal em total e desconta idle+iowait de busy", () => {
    const s = parseCpuStat("cpu  10 0 20 100 30 0 0 0 0 0\n")
    expect(s).toEqual({ busy: 30, total: 160 })
  })

  test("ignora linhas cpuN (só a linha agregada)", () => {
    const s = parseCpuStat("cpu0  999 999 999 0 0 0 0 0\ncpu  1 0 1 8 0 0 0 0\n")
    expect(s).toEqual({ busy: 2, total: 10 })
  })

  test("sem linha cpu retorna undefined", () => {
    expect(parseCpuStat("intr 1 2 3\n")).toBeUndefined()
  })

  test("valores inválidos retornam undefined", () => {
    expect(parseCpuStat("cpu  a b c\n")).toBeUndefined()
  })
})

describe("cpuPercent", () => {
  test("delta entre amostras", () => {
    expect(cpuPercent({ busy: 10, total: 100 }, { busy: 30, total: 200 })).toBe(20)
  })

  test("100% quando todo o delta é busy", () => {
    expect(cpuPercent({ busy: 10, total: 100 }, { busy: 20, total: 110 })).toBe(100)
  })

  test("sem amostra anterior é 0", () => {
    expect(cpuPercent(undefined, { busy: 10, total: 100 })).toBe(0)
  })

  test("delta zero não divide por zero", () => {
    expect(cpuPercent({ busy: 10, total: 100 }, { busy: 10, total: 100 })).toBe(0)
  })
})

describe("parseMeminfo", () => {
  test("usa MemTotal - MemAvailable", () => {
    const m = parseMeminfo("MemTotal: 1000 kB\nMemAvailable: 400 kB\n")
    expect(m).toEqual({ totalKB: 1000, usedKB: 600, availableKB: 400, pct: 60 })
  })

  test("fallback Free + Buffers + Cached quando falta MemAvailable", () => {
    const m = parseMeminfo(
      "MemTotal: 1000 kB\nMemFree: 100 kB\nBuffers: 50 kB\nCached: 250 kB\n",
    )
    expect(m?.availableKB).toBe(400)
    expect(m?.usedKB).toBe(600)
  })

  test("sem MemTotal retorna undefined", () => {
    expect(parseMeminfo("MemFree: 1 kB\n")).toBeUndefined()
  })
})

describe("formatação", () => {
  test("humanKB usa G com 1 casa e M arredondado", () => {
    expect(humanKB(16 * 1024 * 1024)).toBe("16.0G")
    expect(humanKB(1536 * 1024)).toBe("1.5G")
    expect(humanKB(2048)).toBe("2M")
  })

  test("memText: usado/total", () => {
    expect(memText({ totalKB: 16 * 1024 * 1024, usedKB: 8 * 1024 * 1024, availableKB: 0, pct: 50 })).toBe(
      "8.0G/16.0G",
    )
  })

  test("pctText alinha em 3 colunas", () => {
    expect(pctText(7)).toBe("  7%")
    expect(pctText(42.6)).toBe(" 43%")
    expect(pctText(100)).toBe("100%")
  })
})

describe("gradientAt", () => {
  test("pontas e meio batem com verde, amarelo e vermelho", () => {
    expect(gradientAt(0)).toBe("#3ecf6d")
    expect(gradientAt(0.5)).toBe("#f5c542")
    expect(gradientAt(1)).toBe("#ff5f5f")
  })

  test("interpola entre verde e amarelo", () => {
    expect(gradientAt(0.25)).toBe("#9aca58")
  })

  test("interpola entre amarelo e vermelho", () => {
    expect(gradientAt(0.75)).toBe("#fa9251")
  })

  test("clampa fora de 0..1", () => {
    expect(gradientAt(-1)).toBe("#3ecf6d")
    expect(gradientAt(2)).toBe("#ff5f5f")
  })
})

const pidLine = (utime: number, stime: number, rss: number, name = "proc") => {
  const rest: Array<string | number> = Array(25).fill(0)
  rest[0] = "S"
  rest[11] = utime
  rest[12] = stime
  rest[21] = rss
  return `42 (${name}) ${rest.join(" ")}`
}

describe("parsePidStat", () => {
  test("extrai nome com espaços, ticks (utime+stime) e rss", () => {
    expect(parsePidStat(pidLine(10, 20, 3000, "my proc"))).toEqual({
      name: "my proc",
      ticks: 30,
      rssPages: 3000,
    })
  })

  test("nome pode conter parênteses", () => {
    expect(parsePidStat(pidLine(1, 2, 3, "a (b) c"))?.name).toBe("a (b) c")
  })

  test("linha truncada retorna undefined", () => {
    expect(parsePidStat("1 (x) S 1 2")).toBeUndefined()
  })
})

describe("top processos", () => {
  const proc = (pid: number, ticks: number, rssPages = 0) => ({
    pid,
    name: `p${pid}`,
    ticks,
    rssPages,
  })

  test("pickTopCpu usa o maior delta e ignora pid novo", () => {
    const prev = new Map([
      [1, 100],
      [2, 100],
    ])
    expect(pickTopCpu(prev, [proc(1, 150), proc(2, 110), proc(3, 999)], 100)).toEqual({
      name: "p1",
      pid: 1,
      pct: 50,
    })
  })

  test("pickTopCpu sem delta total retorna undefined", () => {
    expect(pickTopCpu(new Map([[1, 0]]), [proc(1, 10)], 0)).toBeUndefined()
  })

  test("pickTopMem usa o maior rss em páginas", () => {
    expect(pickTopMem([proc(1, 0, 10), proc(2, 0, 100), proc(3, 0, 50)], 4)).toEqual({
      name: "p2",
      pid: 2,
      rssKB: 400,
    })
  })
})
