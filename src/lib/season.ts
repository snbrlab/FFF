// 철 꾸미기: 12월 1일 ~ 1월 1일(한국 시간 = 폰 시간)엔 크리스마스 — 동네 로고 산타 모자·눈, 내 집 창밖 눈·트리
export const isXmas = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 1);
