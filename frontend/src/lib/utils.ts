import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, parse, parseISO, isToday, isValid } from "date-fns";
import { ko, enUS } from "date-fns/locale";
import React, { type RefObject } from "react";
import type { AgGridReact } from "ag-grid-react";

/**
 * Tailwind CSS 클래스 합치기 유틸리티
 * 조건부 클래스 할당(clsx)과 클래스 중복 제거(twMerge)를 동시에 처리합니다.
 */
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

/**
 * 날짜 포맷팅 유틸리티
 * @param dateInput - string 또는 Date 객체 ('yyyy-mm-dd', 'yyyymmdd', ISO 문자열 등)
 * @param time_display - true이면 시간(HH:mm:ss) 포함, 기본값 false
 * @param dayofweek - true이면 요일 포함, 기본값 false
 * @param short - true이면 단축 요일 (토 / Sat), 기본값 false. dayofweek=true일 때만 유효
 * @param english - true이면 영어 요일, 기본값 false. dayofweek=true일 때만 유효
 * @returns 포맷팅된 날짜 문자열 (예: '2026-04-11 14:30:00 (토요일)')
 */
export function formatDate(
    dateInput: string | Date | undefined,
    dayofweek = true,
    short = true,
    english = false,
    time_display = false,
): string {
    if (!dateInput) return "-";

    let date: Date;
    if (dateInput instanceof Date) {
        date = dateInput;
    } else if (dateInput.length === 8) {
        date = parse(dateInput, "yyyyMMdd", new Date());
    } else {
        date = parseISO(dateInput);
    }

    if (!isValid(date)) return "Invalid Date : " + dateInput;

    let result = format(date, "yyyy-MM-dd");

    if (time_display) {
        result += " " + format(date, "HH:mm:ss");
    }

    if (dayofweek) {
        const pattern = short ? "EEE" : "EEEE";
        const locale = english ? enUS : ko;
        result += ` (${format(date, pattern, { locale })})`;
    }

    return result;
}

/**
 * 날짜 문자열에서 요일을 반환합니다.
 * @param dateStr - 'yyyy-mm-dd' 또는 'yyyymmdd' 형식
 * @param short - true이면 단축 요일 (토 / Sat), false이면 전체 (토요일 / Saturday)
 * @param english - true이면 영어, false이면 한국어
 */
export const getDayOfWeek = (dateStr: string, short = false, english = false): string => {
    try {
        const d = dateStr.length === 8
            ? parse(dateStr, "yyyyMMdd", new Date())
            : parseISO(dateStr);
        if (!isValid(d)) return "";
        const pattern = short ? "EEE" : "EEEE";
        const locale = english ? enUS : ko;
        return format(d, pattern, { locale });
    } catch (e) {
        console.error("Invalid date format", e);
        return "";
    }
}

/**
 * Date 또는 날짜 문자열을 yyyymmdd 형식으로 변환합니다.
 * @param input - Date 객체, 'yyyy-mm-dd', 또는 'yyyymmdd' 형식의 문자열
 * @returns 'yyyymmdd' 형식의 날짜 문자열 (예: '20260412')
 */
export const formatYmd = (input: Date | string): string => {
    if (input instanceof Date) {
        return format(input, "yyyyMMdd");
    }
    return input.replace(/\D/g, "");
}

/**
 * 파일 크기를 사람이 읽기 쉬운 문자열로 변환합니다.
 * @param bytes - 바이트 단위의 파일 크기
 * @returns 포맷팅된 파일 크기 문자열 (예: '1.5 MB', '320.0 KB')
 */
export function formatFileSize(bytes: number) {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

/**
 * yyyymmdd / yyyy-MM-dd / Date 입력값을 일 단위로 이동한 yyyymmdd 문자열로 반환합니다.
 */
export function addYmd(input: string | Date, days: number): string {
    const date = addDate(input, days)
    if (!isValid(date)) return ''

    return format(date, 'yyyyMMdd')
}

/**
 * yyyymmdd / yyyy-MM-dd / Date 입력값을 일 단위로 이동한 Date 객체로 반환합니다.
 */
export function addDate(input: string | Date, days: number): Date {
    const normalizedYmd = formatYmd(input)
    if (!/^\d{8}$/.test(normalizedYmd)) return new Date(NaN)

    const date = parse(normalizedYmd, 'yyyyMMdd', new Date())
    if (!isValid(date)) return new Date(NaN)

    date.setDate(date.getDate() + days)
    return date
}

/**
 * 천단위로 콤마를 추가하여 숫자를 포맷팅합니다.
 * @param count 숫자(number) 또는 undefined
 * @param defaultValue count가 undefined일 때 반환할 기본값
 * @returns 포맷팅된 숫자 문자열 또는 기본값
 */
export function formatCount(count: number | undefined, defaultValue = '-'): string {
    if (count === undefined || count === null) return defaultValue
    return count.toLocaleString('en-US')
}
/**
 * 비용(cost) 숫자를 천단위로 콤마를 추가하여 포맷팅합니다.
 * @param cost 숫자(number) 또는 null/undefined
 * @param defaultValue cost가 null/undefined일 때 반환할 기본값 (기본값은 '0')
 * @returns 포맷팅된 비용 문자열 또는 기본값
 */
export function formatCost(cost: number | null | undefined, defaultValue = '0'): string {
    if (cost === undefined || cost === null) return defaultValue
    return cost.toLocaleString('en-US')
}

/**
 * 게시글 목록 등에서 사용하는 날짜 포맷 유틸리티.
 * 오늘 날짜면 시간(HH:mm), 그 외에는 yyyy. MM. dd. 형식으로 반환합니다.
 */
export function formatRelativeDateTime(dateInput: string | null | undefined): string {
    if (!dateInput) return ''

    const date = parseISO(dateInput)
    if (!isValid(date)) return ''

    if (isToday(date)) {
        return format(date, 'HH:mm')
    }

    return format(date, 'yyyy-MM-dd', { locale: ko })
}

/**
 * 숫자로 변환합니다 (콤마 제거 포함)
 */
export const toNum = (v: unknown): number => {
    if (v === undefined || v === null || v === '') return 0
    return Number(String(v).replace(/,/g, ''))
}

/**
 * 천단위 콤마 포맷팅
 */
export const fmt = (v: number | null | undefined) => {
    if (v === undefined || v === null) return ''
    return v.toLocaleString('ko-KR')
}

/**
 * 수익률/금액에 따른 색상 스타일
 */
export const colorStyle = (v: number): React.CSSProperties =>
    v > 0 ? { color: '#ef4444', fontWeight: 600 } : v < 0 ? { color: '#3b82f6', fontWeight: 600 } : {}

/** 
 * 숫자 comparator (정렬용) 
 */
export const numComparator = (a: unknown, b: unknown) => toNum(a) - toNum(b)

/** 
 * CSV 내보내기 
 */
export function exportCsv(gridRef: RefObject<AgGridReact | null>, fileName: string) {
    gridRef.current?.api?.exportDataAsCsv({ fileName })
}
/**
 * 부호를 붙인 천단위 포맷. 양수는 '+', 음수는 '-', 0은 부호 없음
 * digits를 주면 소수점 자릿수를 고정한다 (수익률 등)
 * 예: signedFmt(1234) → '+1,234', signedFmt(-14.1, 2) → '-14.10'
 */
export const signedFmt = (v: unknown, digits?: number): string => {
    const n = toNum(v)
    if (!Number.isFinite(n)) return '-'
    const s = Math.abs(n).toLocaleString('ko-KR', digits === undefined
        ? { maximumFractionDigits: 2 }
        : { minimumFractionDigits: digits, maximumFractionDigits: digits })
    return n > 0 ? `+${s}` : n < 0 ? `-${s}` : s
}

/**
 * 등락에 따른 tailwind 글자색 클래스 (상승 빨강, 하락 파랑, 보합 회색)
 */
export const signColorClass = (v: unknown): string => {
    const n = toNum(v)
    return n > 0 ? 'text-red-600' : n < 0 ? 'text-blue-600' : 'text-gray-500'
}

/**
 * 억 단위 금액을 '조/억'으로 표시
 * 예: formatEok(10482378) → '1,048조 2,378억', formatEok(5300) → '5,300억'
 */
export const formatEok = (v: unknown): string => {
    const n = Math.round(Math.abs(toNum(v)))
    if (!n) return '-'
    const jo = Math.floor(n / 10000)
    const eok = n % 10000
    if (!jo) return `${eok.toLocaleString('ko-KR')}억`
    return eok ? `${jo.toLocaleString('ko-KR')}조 ${eok.toLocaleString('ko-KR')}억` : `${jo.toLocaleString('ko-KR')}조`
}
