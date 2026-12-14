declare module 'lunar-javascript' {
  export class Solar {
    static fromYmdHms(year: number, month: number, day: number, hour: number, minute: number, second: number): Solar
    getLunar(): Lunar
    toYmd(): string
  }

  export interface EightChar {
    getDay(): string
    getTime(): string
  }

  export interface Lunar {
    getEightChar(): EightChar
    getYearInGanZhiExact(): string
    getMonthInGanZhiExact(): string
  }
  export const Lunar: { fromYmd(year: number, month: number, day: number): Lunar & { getSolar(): Solar } }
}
