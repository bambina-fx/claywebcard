/* =========================================================
   CLAYWEBCARD — Cloudflare Pages (_worker.js) + D1
   Binding wajib: D1 database dengan nama variabel "DB".
   Variabel opsional: ADMIN_PASSWORD (password admin awal).
   ========================================================= */

const DEFAULT_ADMIN_USER = 'admin';
const DEFAULT_ADMIN_PASS = 'ClayAdmin#2026';
const SEED_DEMO = true;
const PBKDF2_ITER = 30000;
const SESSION_DAYS = 14;
const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;
const TZ = 'Asia/Jakarta';

// Ikon: Font Awesome Free (CC BY 4.0)
const ICONS = {"instagram":["0 0 448 512","M224.3 141a115 115 0 1 0 -.6 230 115 115 0 1 0 .6-230zm-.6 40.4a74.6 74.6 0 1 1 .6 149.2 74.6 74.6 0 1 1 -.6-149.2zm93.4-45.1a26.8 26.8 0 1 1 53.6 0 26.8 26.8 0 1 1 -53.6 0zm129.7 27.2c-1.7-35.9-9.9-67.7-36.2-93.9-26.2-26.2-58-34.4-93.9-36.2-37-2.1-147.9-2.1-184.9 0-35.8 1.7-67.6 9.9-93.9 36.1s-34.4 58-36.2 93.9c-2.1 37-2.1 147.9 0 184.9 1.7 35.9 9.9 67.7 36.2 93.9s58 34.4 93.9 36.2c37 2.1 147.9 2.1 184.9 0 35.9-1.7 67.7-9.9 93.9-36.2 26.2-26.2 34.4-58 36.2-93.9 2.1-37 2.1-147.8 0-184.8zM399 388c-7.8 19.6-22.9 34.7-42.6 42.6-29.5 11.7-99.5 9-132.1 9s-102.7 2.6-132.1-9c-19.6-7.8-34.7-22.9-42.6-42.6-11.7-29.5-9-99.5-9-132.1s-2.6-102.7 9-132.1c7.8-19.6 22.9-34.7 42.6-42.6 29.5-11.7 99.5-9 132.1-9s102.7-2.6 132.1 9c19.6 7.8 34.7 22.9 42.6 42.6 11.7 29.5 9 99.5 9 132.1s2.7 102.7-9 132.1z"],"tiktok":["0 0 448 512","M448.5 209.9c-44 .1-87-13.6-122.8-39.2l0 178.7c0 33.1-10.1 65.4-29 92.6s-45.6 48-76.6 59.6-64.8 13.5-96.9 5.3-60.9-25.9-82.7-50.8-35.3-56-39-88.9 2.9-66.1 18.6-95.2 40-52.7 69.6-67.7 62.9-20.5 95.7-16l0 89.9c-15-4.7-31.1-4.6-46 .4s-27.9 14.6-37 27.3-14 28.1-13.9 43.9 5.2 31 14.5 43.7 22.4 22.1 37.4 26.9 31.1 4.8 46-.1 28-14.4 37.2-27.1 14.2-28.1 14.2-43.8l0-349.4 88 0c-.1 7.4 .6 14.9 1.9 22.2 3.1 16.3 9.4 31.9 18.7 45.7s21.3 25.6 35.2 34.6c19.9 13.1 43.2 20.1 67 20.1l0 87.4z"],"linkedin":["0 0 448 512","M100.3 448l-92.9 0 0-299.1 92.9 0 0 299.1zM53.8 108.1C24.1 108.1 0 83.5 0 53.8 0 39.5 5.7 25.9 15.8 15.8s23.8-15.8 38-15.8 27.9 5.7 38 15.8 15.8 23.8 15.8 38c0 29.7-24.1 54.3-53.8 54.3zM447.9 448l-92.7 0 0-145.6c0-34.7-.7-79.2-48.3-79.2-48.3 0-55.7 37.7-55.7 76.7l0 148.1-92.8 0 0-299.1 89.1 0 0 40.8 1.3 0c12.4-23.5 42.7-48.3 87.9-48.3 94 0 111.3 61.9 111.3 142.3l0 164.3-.1 0z"],"facebook":["0 0 320 512","M80 299.3l0 212.7 116 0 0-212.7 86.5 0 18-97.8-104.5 0 0-34.6c0-51.7 20.3-71.5 72.7-71.5 16.3 0 29.4 .4 37 1.2l0-88.7C291.4 4 256.4 0 236.2 0 129.3 0 80 50.5 80 159.4l0 42.1-66 0 0 97.8 66 0z"],"x":["0 0 448 512","M357.2 48L427.8 48 273.6 224.2 455 464 313 464 201.7 318.6 74.5 464 3.8 464 168.7 275.5-5.2 48 140.4 48 240.9 180.9 357.2 48zM332.4 421.8l39.1 0-252.4-333.8-42 0 255.3 333.8z"],"youtube":["0 0 576 512","M549.7 124.1C543.5 100.4 524.9 81.8 501.4 75.5 458.9 64 288.1 64 288.1 64S117.3 64 74.7 75.5C51.2 81.8 32.7 100.4 26.4 124.1 15 167 15 256.4 15 256.4s0 89.4 11.4 132.3c6.3 23.6 24.8 41.5 48.3 47.8 42.6 11.5 213.4 11.5 213.4 11.5s170.8 0 213.4-11.5c23.5-6.3 42-24.2 48.3-47.8 11.4-42.9 11.4-132.3 11.4-132.3s0-89.4-11.4-132.3zM232.2 337.6l0-162.4 142.7 81.2-142.7 81.2z"],"github":["0 0 512 512","M216.5 362.5c-66-8-112.5-55.5-112.5-117 0-25 9-52 24-70-6.5-16.5-5.5-51.5 2-66 20-2.5 47 8 63 22.5 19-6 39-9 63.5-9s44.5 3 62.5 8.5c15.5-14 43-24.5 63-22 7 13.5 8 48.5 1.5 65.5 16 19 24.5 44.5 24.5 70.5 0 61.5-46.5 108-113.5 116.5 17 11 28.5 35 28.5 62.5l0 52C323 491.5 335.5 500 350.5 494 441 459.5 512 369 512 257 512 115.5 397 0 255.5 0S0 115.5 0 257c0 111 70.5 203 165.5 237.5 13.5 5 26.5-4 26.5-17.5l0-40c-7 3-16 5-24 5-33 0-52.5-18-66.5-51.5-5.5-13.5-11.5-21.5-23-23-6-.5-8-3-8-6 0-6 10-10.5 20-10.5 14.5 0 27 9 40 27.5 10 14.5 20.5 21 33 21s20.5-4.5 32-16c8.5-8.5 15-16 21-21z"],"whatsapp":["0 0 448 512","M380.9 97.1c-41.9-42-97.7-65.1-157-65.1-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480 117.7 449.1c32.4 17.7 68.9 27 106.1 27l.1 0c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3 18.6-68.1-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1s56.2 81.2 56.1 130.5c0 101.8-84.9 184.6-186.6 184.6zM325.1 300.5c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8s-14.3 18-17.6 21.8c-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7 .9-6.9-.5-9.7s-12.5-30.1-17.1-41.2c-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2s-9.7 1.4-14.8 6.9c-5.1 5.6-19.4 19-19.4 46.3s19.9 53.7 22.6 57.4c2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4s4.6-24.1 3.2-26.4c-1.3-2.5-5-3.9-10.5-6.6z"],"website":["0 0 512 512","M351.9 280l-190.9 0c2.9 64.5 17.2 123.9 37.5 167.4 11.4 24.5 23.7 41.8 35.1 52.4 11.2 10.5 18.9 12.2 22.9 12.2s11.7-1.7 22.9-12.2c11.4-10.6 23.7-28 35.1-52.4 20.3-43.5 34.6-102.9 37.5-167.4zM160.9 232l190.9 0C349 167.5 334.7 108.1 314.4 64.6 303 40.2 290.7 22.8 279.3 12.2 268.1 1.7 260.4 0 256.4 0s-11.7 1.7-22.9 12.2c-11.4 10.6-23.7 28-35.1 52.4-20.3 43.5-34.6 102.9-37.5 167.4zm-48 0C116.4 146.4 138.5 66.9 170.8 14.7 78.7 47.3 10.9 131.2 1.5 232l111.4 0zM1.5 280c9.4 100.8 77.2 184.7 169.3 217.3-32.3-52.2-54.4-131.7-57.9-217.3L1.5 280zm398.4 0c-3.5 85.6-25.6 165.1-57.9 217.3 92.1-32.7 159.9-116.5 169.3-217.3l-111.4 0zm111.4-48C501.9 131.2 434.1 47.3 342 14.7 374.3 66.9 396.4 146.4 399.9 232l111.4 0z"],"mail":["0 0 512 512","M48 64c-26.5 0-48 21.5-48 48 0 15.1 7.1 29.3 19.2 38.4l208 156c17.1 12.8 40.5 12.8 57.6 0l208-156c12.1-9.1 19.2-23.3 19.2-38.4 0-26.5-21.5-48-48-48L48 64zM0 196L0 384c0 35.3 28.7 64 64 64l384 0c35.3 0 64-28.7 64-64l0-188-198.4 148.8c-34.1 25.6-81.1 25.6-115.2 0L0 196z"],"location":["0 0 384 512","M0 188.6C0 84.4 86 0 192 0S384 84.4 384 188.6c0 119.3-120.2 262.3-170.4 316.8-11.8 12.8-31.5 12.8-43.3 0-50.2-54.5-170.4-197.5-170.4-316.8zM192 256a64 64 0 1 0 0-128 64 64 0 1 0 0 128z"],"cake":["0 0 448 512","M86.4-10.5L61.8 31.6C58 38.1 56 45.6 56 53.2L56 56c0 22.1 17.9 40 40 40s40-17.9 40-40l0-2.8c0-7.6-2-15-5.8-21.6L105.6-10.5c-2-3.4-5.7-5.5-9.6-5.5s-7.6 2.1-9.6 5.5zm128 0L189.8 31.6c-3.8 6.5-5.8 14-5.8 21.6l0 2.8c0 22.1 17.9 40 40 40s40-17.9 40-40l0-2.8c0-7.6-2-15-5.8-21.6L233.6-10.5c-2-3.4-5.7-5.5-9.6-5.5s-7.6 2.1-9.6 5.5zM317.8 31.6c-3.8 6.5-5.8 14-5.8 21.6l0 2.8c0 22.1 17.9 40 40 40s40-17.9 40-40l0-2.8c0-7.6-2-15-5.8-21.6L361.6-10.5c-2-3.4-5.7-5.5-9.6-5.5s-7.6 2.1-9.6 5.5L317.8 31.6zM128 160c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 53.5C26.7 226.6 0 262.2 0 304l0 20.8c20.9 1.3 41.6 7.3 60.3 18l7.1 4.1c26.3 15 58.9 13.4 83.6-4.2 43.7-31.2 102.3-31.2 146 0 24.6 17.6 57.3 19.3 83.6 4.2l7.1-4.1c18.7-10.7 39.3-16.7 60.3-18l0-20.8c0-41.8-26.7-77.4-64-90.5l0-53.5c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 48-64 0 0-48c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 48-64 0 0-48zM448 373c-12.7 1.2-25.1 5-36.5 11.5l-7.1 4.1c-42.6 24.3-95.4 21.7-135.3-6.8-27-19.3-63.2-19.3-90.2 0-39.9 28.5-92.7 31.2-135.3 6.8l-7.1-4.1C25.1 378 12.7 374.1 0 373l0 75c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-75z"],"briefcase":["0 0 512 512","M200 48l112 0c4.4 0 8 3.6 8 8l0 40-128 0 0-40c0-4.4 3.6-8 8-8zm-56 8l0 40-80 0C28.7 96 0 124.7 0 160l0 96 512 0 0-96c0-35.3-28.7-64-64-64l-80 0 0-40c0-30.9-25.1-56-56-56L200 0c-30.9 0-56 25.1-56 56zM512 304l-192 0 0 16c0 17.7-14.3 32-32 32l-64 0c-17.7 0-32-14.3-32-32l0-16-192 0 0 112c0 35.3 28.7 64 64 64l384 0c35.3 0 64-28.7 64-64l0-112z"],"qrcode":["0 0 448 512","M64 160l64 0 0-64-64 0 0 64zM0 80C0 53.5 21.5 32 48 32l96 0c26.5 0 48 21.5 48 48l0 96c0 26.5-21.5 48-48 48l-96 0c-26.5 0-48-21.5-48-48L0 80zM64 416l64 0 0-64-64 0 0 64zM0 336c0-26.5 21.5-48 48-48l96 0c26.5 0 48 21.5 48 48l0 96c0 26.5-21.5 48-48 48l-96 0c-26.5 0-48-21.5-48-48l0-96zM320 96l0 64 64 0 0-64-64 0zM304 32l96 0c26.5 0 48 21.5 48 48l0 96c0 26.5-21.5 48-48 48l-96 0c-26.5 0-48-21.5-48-48l0-96c0-26.5 21.5-48 48-48zM288 352a32 32 0 1 1 0-64 32 32 0 1 1 0 64zm0 64c17.7 0 32 14.3 32 32s-14.3 32-32 32-32-14.3-32-32 14.3-32 32-32zm96 32c0-17.7 14.3-32 32-32s32 14.3 32 32-14.3 32-32 32-32-14.3-32-32zm32-96a32 32 0 1 1 0-64 32 32 0 1 1 0 64zm-32 32a32 32 0 1 1 -64 0 32 32 0 1 1 64 0z"],"idcard":["0 0 576 512","M64 32C28.7 32 0 60.7 0 96L0 416c0 35.3 28.7 64 64 64l448 0c35.3 0 64-28.7 64-64l0-320c0-35.3-28.7-64-64-64L64 32zm80 256l64 0c44.2 0 80 35.8 80 80 0 8.8-7.2 16-16 16L80 384c-8.8 0-16-7.2-16-16 0-44.2 35.8-80 80-80zm-24-96a56 56 0 1 1 112 0 56 56 0 1 1 -112 0zm240-48l112 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-112 0c-13.3 0-24-10.7-24-24s10.7-24 24-24zm0 96l112 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-112 0c-13.3 0-24-10.7-24-24s10.7-24 24-24z"],"user":["0 0 448 512","M224 248a120 120 0 1 0 0-240 120 120 0 1 0 0 240zm-29.7 56C95.8 304 16 383.8 16 482.3 16 498.7 29.3 512 45.7 512l356.6 0c16.4 0 29.7-13.3 29.7-29.7 0-98.5-79.8-178.3-178.3-178.3l-59.4 0z"],"arrow-right":["0 0 512 512","M502.6 278.6c12.5-12.5 12.5-32.8 0-45.3l-160-160c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L402.7 224 32 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l370.7 0-105.4 105.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l160-160z"],"download":["0 0 448 512","M256 32c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 210.7-41.4-41.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l96 96c12.5 12.5 32.8 12.5 45.3 0l96-96c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 242.7 256 32zM64 320c-35.3 0-64 28.7-64 64l0 32c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-32c0-35.3-28.7-64-64-64l-46.9 0-56.6 56.6c-31.2 31.2-81.9 31.2-113.1 0L110.9 320 64 320zm304 56a24 24 0 1 1 0 48 24 24 0 1 1 0-48z"],"share":["0 0 512 512","M384 192c53 0 96-43 96-96s-43-96-96-96-96 43-96 96c0 5.4 .5 10.8 1.3 16L159.6 184.1c-16.9-15-39.2-24.1-63.6-24.1-53 0-96 43-96 96s43 96 96 96c24.4 0 46.6-9.1 63.6-24.1L289.3 400c-.9 5.2-1.3 10.5-1.3 16 0 53 43 96 96 96s96-43 96-96-43-96-96-96c-24.4 0-46.6 9.1-63.6 24.1L190.7 272c.9-5.2 1.3-10.5 1.3-16s-.5-10.8-1.3-16l129.7-72.1c16.9 15 39.2 24.1 63.6 24.1z"],"copy":["0 0 448 512","M192 0c-35.3 0-64 28.7-64 64l0 256c0 35.3 28.7 64 64 64l192 0c35.3 0 64-28.7 64-64l0-200.6c0-17.4-7.1-34.1-19.7-46.2L370.6 17.8C358.7 6.4 342.8 0 326.3 0L192 0zM64 128c-35.3 0-64 28.7-64 64L0 448c0 35.3 28.7 64 64 64l192 0c35.3 0 64-28.7 64-64l0-16-64 0 0 16-192 0 0-256 16 0 0-64-16 0z"],"rotate":["0 0 512 512","M480.1 192l7.9 0c13.3 0 24-10.7 24-24l0-144c0-9.7-5.8-18.5-14.8-22.2S477.9 .2 471 7L419.3 58.8C375 22.1 318 0 256 0 127 0 20.3 95.4 2.6 219.5 .1 237 12.2 253.2 29.7 255.7s33.7-9.7 36.2-27.1C79.2 135.5 159.3 64 256 64 300.4 64 341.2 79 373.7 104.3L327 151c-6.9 6.9-8.9 17.2-5.2 26.2S334.3 192 344 192l136.1 0zm29.4 100.5c2.5-17.5-9.7-33.7-27.1-36.2s-33.7 9.7-36.2 27.1c-13.3 93-93.4 164.5-190.1 164.5-44.4 0-85.2-15-117.7-40.3L185 361c6.9-6.9 8.9-17.2 5.2-26.2S177.7 320 168 320L24 320c-13.3 0-24 10.7-24 24L0 488c0 9.7 5.8 18.5 14.8 22.2S34.1 511.8 41 505l51.8-51.8C137 489.9 194 512 256 512 385 512 491.7 416.6 509.4 292.5z"],"check":["0 0 448 512","M434.8 70.1c14.3 10.4 17.5 30.4 7.1 44.7l-256 352c-5.5 7.6-14 12.3-23.4 13.1s-18.5-2.7-25.1-9.3l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l101.5 101.5 234-321.7c10.4-14.3 30.4-17.5 44.7-7.1z"],"crown":["0 0 576 512","M313 87.2c9.2-7.3 15-18.6 15-31.2 0-22.1-17.9-40-40-40s-40 17.9-40 40c0 12.6 5.9 23.9 15 31.2L194.6 194.8c-10 15.7-31.3 19.6-46.2 8.4L88.9 158.7c4.5-6.4 7.1-14.3 7.1-22.7 0-22.1-17.9-40-40-40s-40 17.9-40 40c0 21.8 17.5 39.6 39.2 40L87.8 393.5c4.7 31.3 31.6 54.5 63.3 54.5l273.8 0c31.7 0 58.6-23.2 63.3-54.5L520.8 176c21.7-.4 39.2-18.2 39.2-40 0-22.1-17.9-40-40-40s-40 17.9-40 40c0 8.4 2.6 16.3 7.1 22.7l-59.4 44.6c-14.9 11.2-36.2 7.3-46.2-8.4L313 87.2z"],"pen":["0 0 512 512","M352.9 21.2L308 66.1 445.9 204 490.8 159.1C504.4 145.6 512 127.2 512 108s-7.6-37.6-21.2-51.1L455.1 21.2C441.6 7.6 423.2 0 404 0s-37.6 7.6-51.1 21.2zM274.1 100L58.9 315.1c-10.7 10.7-18.5 24.1-22.6 38.7L.9 481.6c-2.3 8.3 0 17.3 6.2 23.4s15.1 8.5 23.4 6.2l127.8-35.5c14.6-4.1 27.9-11.8 38.7-22.6L412 237.9 274.1 100z"],"lock":["0 0 384 512","M128 96l0 64 128 0 0-64c0-35.3-28.7-64-64-64s-64 28.7-64 64zM64 160l0-64C64 25.3 121.3-32 192-32S320 25.3 320 96l0 64c35.3 0 64 28.7 64 64l0 224c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 224c0-35.3 28.7-64 64-64z"],"external":["0 0 512 512","M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0-201.4 201.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3 448 192c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 96C35.8 96 0 131.8 0 176L0 432c0 44.2 35.8 80 80 80l256 0c44.2 0 80-35.8 80-80l0-80c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 80c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-256c0-8.8 7.2-16 16-16l80 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 96z"],"eye":["0 0 576 512","M288 32c-80.8 0-145.5 36.8-192.6 80.6-46.8 43.5-78.1 95.4-93 131.1-3.3 7.9-3.3 16.7 0 24.6 14.9 35.7 46.2 87.7 93 131.1 47.1 43.7 111.8 80.6 192.6 80.6s145.5-36.8 192.6-80.6c46.8-43.5 78.1-95.4 93-131.1 3.3-7.9 3.3-16.7 0-24.6-14.9-35.7-46.2-87.7-93-131.1-47.1-43.7-111.8-80.6-192.6-80.6zM144 256a144 144 0 1 1 288 0 144 144 0 1 1 -288 0zm144-64c0 35.3-28.7 64-64 64-11.5 0-22.3-3-31.7-8.4-1 10.9-.1 22.1 2.9 33.2 13.7 51.2 66.4 81.6 117.6 67.9s81.6-66.4 67.9-117.6c-12.2-45.7-55.5-74.8-101.1-70.8 5.3 9.3 8.4 20.1 8.4 31.7z"],"trash":["0 0 448 512","M136.7 5.9L128 32 32 32C14.3 32 0 46.3 0 64S14.3 96 32 96l384 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-96 0-8.7-26.1C306.9-7.2 294.7-16 280.9-16L167.1-16c-13.8 0-26 8.8-30.4 21.9zM416 144L32 144 53.1 467.1C54.7 492.4 75.7 512 101 512L347 512c25.3 0 46.3-19.6 47.9-44.9L416 144z"],"plus":["0 0 448 512","M256 64c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 160-160 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l160 0 0 160c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160 160 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-160 0 0-160z"],"close":["0 0 384 512","M55.1 73.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L147.2 256 9.9 393.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192.5 301.3 329.9 438.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L237.8 256 375.1 118.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192.5 210.7 55.1 73.4z"],"logout":["0 0 512 512","M505 273c9.4-9.4 9.4-24.6 0-33.9L361 95c-6.9-6.9-17.2-8.9-26.2-5.2S320 102.3 320 112l0 80-112 0c-26.5 0-48 21.5-48 48l0 32c0 26.5 21.5 48 48 48l112 0 0 80c0 9.7 5.8 18.5 14.8 22.2s19.3 1.7 26.2-5.2L505 273zM160 96c17.7 0 32-14.3 32-32s-14.3-32-32-32L96 32C43 32 0 75 0 128L0 384c0 53 43 96 96 96l64 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-64 0c-17.7 0-32-14.3-32-32l0-256c0-17.7 14.3-32 32-32l64 0z"],"gauge":["0 0 512 512","M0 256a256 256 0 1 1 512 0 256 256 0 1 1 -512 0zm320 96c0-26.9-16.5-49.9-40-59.3L280 120c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 172.7c-23.5 9.5-40 32.5-40 59.3 0 35.3 28.7 64 64 64s64-28.7 64-64zM144 176a32 32 0 1 0 0-64 32 32 0 1 0 0 64zm-16 80a32 32 0 1 0 -64 0 32 32 0 1 0 64 0zm288 32a32 32 0 1 0 0-64 32 32 0 1 0 0 64zM400 144a32 32 0 1 0 -64 0 32 32 0 1 0 64 0z"],"users":["0 0 640 512","M320 16a104 104 0 1 1 0 208 104 104 0 1 1 0-208zM96 88a72 72 0 1 1 0 144 72 72 0 1 1 0-144zM0 416c0-70.7 57.3-128 128-128 12.8 0 25.2 1.9 36.9 5.4-32.9 36.8-52.9 85.4-52.9 138.6l0 16c0 11.4 2.4 22.2 6.7 32L32 480c-17.7 0-32-14.3-32-32l0-32zm521.3 64c4.3-9.8 6.7-20.6 6.7-32l0-16c0-53.2-20-101.8-52.9-138.6 11.7-3.5 24.1-5.4 36.9-5.4 70.7 0 128 57.3 128 128l0 32c0 17.7-14.3 32-32 32l-86.7 0zM472 160a72 72 0 1 1 144 0 72 72 0 1 1 -144 0zM160 432c0-88.4 71.6-160 160-160s160 71.6 160 160l0 16c0 17.7-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32l0-16z"],"gear":["0 0 512 512","M195.1 9.5C198.1-5.3 211.2-16 226.4-16l59.8 0c15.2 0 28.3 10.7 31.3 25.5L332 79.5c14.1 6 27.3 13.7 39.3 22.8l67.8-22.5c14.4-4.8 30.2 1.2 37.8 14.4l29.9 51.8c7.6 13.2 4.9 29.8-6.5 39.9L447 233.3c.9 7.4 1.3 15 1.3 22.7s-.5 15.3-1.3 22.7l53.4 47.5c11.4 10.1 14 26.8 6.5 39.9l-29.9 51.8c-7.6 13.1-23.4 19.2-37.8 14.4l-67.8-22.5c-12.1 9.1-25.3 16.7-39.3 22.8l-14.4 69.9c-3.1 14.9-16.2 25.5-31.3 25.5l-59.8 0c-15.2 0-28.3-10.7-31.3-25.5l-14.4-69.9c-14.1-6-27.2-13.7-39.3-22.8L73.5 432.3c-14.4 4.8-30.2-1.2-37.8-14.4L5.8 366.1c-7.6-13.2-4.9-29.8 6.5-39.9l53.4-47.5c-.9-7.4-1.3-15-1.3-22.7s.5-15.3 1.3-22.7L12.3 185.8c-11.4-10.1-14-26.8-6.5-39.9L35.7 94.1c7.6-13.2 23.4-19.2 37.8-14.4l67.8 22.5c12.1-9.1 25.3-16.7 39.3-22.8L195.1 9.5zM256.3 336a80 80 0 1 0 -.6-160 80 80 0 1 0 .6 160z"],"receipt":["0 0 384 512","M14 2.2C22.5-1.7 32.5-.3 39.6 5.8L80 40.4 120.4 5.8c9-7.7 22.3-7.7 31.2 0L192 40.4 232.4 5.8c9-7.7 22.2-7.7 31.2 0L304 40.4 344.4 5.8c7.1-6.1 17.1-7.5 25.6-3.6S384 14.6 384 24l0 464c0 9.4-5.5 17.9-14 21.8s-18.5 2.5-25.6-3.6l-40.4-34.6-40.4 34.6c-9 7.7-22.2 7.7-31.2 0l-40.4-34.6-40.4 34.6c-9 7.7-22.3 7.7-31.2 0L80 471.6 39.6 506.2c-7.1 6.1-17.1 7.5-25.6 3.6S0 497.4 0 488L0 24C0 14.6 5.5 6.1 14 2.2zM104 136c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0zM80 352c0 13.3 10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0c-13.3 0-24 10.7-24 24zm24-120c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0z"]};

/* ---------------- util ---------------- */
const enc = new TextEncoder();
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const now = () => new Date().toISOString();
const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const randHex = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const splitList = (s) => String(s || '').split(/[,\n]+/).map((x) => x.trim()).filter(Boolean);
const cut = (s, n) => String(s ?? '').trim().slice(0, n);
const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };

function randomPassword(len = 10) {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint8Array(len))].map((b) => c[b % c.length]).join('');
}

async function hashPassword(pw, salt = crypto.getRandomValues(new Uint8Array(16)), iter = PBKDF2_ITER) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
  return `pbkdf2$${iter}$${b64(salt)}$${b64(bits)}`;
}
async function verifyPassword(pw, stored) {
  const [alg, iter, salt, hash] = String(stored || '').split('$');
  if (alg !== 'pbkdf2') return false;
  const test = (await hashPassword(String(pw), unb64(salt), +iter)).split('$')[3];
  if (test.length !== hash.length) return false;
  let d = 0; for (let i = 0; i < test.length; i++) d |= test.charCodeAt(i) ^ hash.charCodeAt(i);
  return d === 0;
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function tanggalId(s, withTime = false) {
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const [y, m, d] = s.split('-'); return `${+d} ${BULAN[+m - 1]} ${y}`; }
  const dt = new Date(s); if (isNaN(dt)) return s;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(dt).map((x) => [x.type, x.value]));
  return `${+p.day} ${BULAN[+p.month - 1]} ${p.year}` + (withTime ? `, ${p.hour}:${p.minute}` : '');
}
const rupiah = (n) => 'Rp' + Math.round(+n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function initials(name) { return (String(name).trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('') || 'C').toUpperCase(); }
function normalizeWa(n) { n = String(n || '').replace(/\D+/g, ''); if (n.startsWith('0')) n = '62' + n.slice(1); if (n.startsWith('8')) n = '62' + n; return n; }
const waLink = (n, t = '') => 'https://wa.me/' + normalizeWa(n) + (t ? '?text=' + encodeURIComponent(t) : '');
function prettyWa(n) { n = normalizeWa(n); return n ? '+' + n.slice(0, 2) + ' ' + n.slice(2).replace(/(.{4})/g, '$1 ').trim() : ''; }
const validUsername = (u) => /^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/.test(u);
const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : u ? 'https://' + u : '');

const NETWORKS = {
  instagram: ['Instagram', 'https://instagram.com/%s'],
  tiktok: ['TikTok', 'https://www.tiktok.com/@%s'],
  linkedin: ['LinkedIn', 'https://www.linkedin.com/in/%s'],
  facebook: ['Facebook', 'https://facebook.com/%s'],
  x: ['X (Twitter)', 'https://x.com/%s'],
  youtube: ['YouTube', 'https://youtube.com/@%s'],
  github: ['GitHub', 'https://github.com/%s'],
  website: ['Website', '%s'],
};
function socialUrl(k, v) {
  v = String(v || '').trim(); if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (k === 'website') return 'https://' + v;
  return (NETWORKS[k]?.[1] || '%s').replace('%s', encodeURIComponent(v.replace(/^@/, '')));
}
function socialHandle(k, v) {
  v = String(v || '').trim();
  if (k === 'website') return v.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  if (/^https?:\/\//i.test(v)) { try { v = new URL(v).pathname.split('/').filter(Boolean).pop() || v; } catch {} }
  return '@' + v.replace(/^@/, '');
}

function icon(name, cls = 'ico') {
  const i = ICONS[name]; if (!i) return '';
  return `<svg class="${cls}" viewBox="${i[0]}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${i[1]}"/></svg>`;
}
let markN = 0;
function brandMark(cls = 'brand-mark') {
  const id = 'gm' + (++markN);
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1DFA6"/><stop offset=".55" stop-color="#C9A24D"/><stop offset="1" stop-color="#8E6B2C"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="14" fill="#0B0B0C" stroke="url(#${id})" stroke-width="1.5"/><path d="M41.5 21.2A15 15 0 1 0 41.5 42.8" fill="none" stroke="url(#${id})" stroke-width="4.2" stroke-linecap="round"/><path d="M44 32l3.2-3.2L50.4 32l-3.2 3.2z" fill="url(#${id})"/></svg>`;
}

/* ---------------- database ---------------- */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', plan TEXT NOT NULL DEFAULT 'free', status TEXT NOT NULL DEFAULT 'active', premium_since TEXT, created_at TEXT NOT NULL, last_login TEXT)`,
  `CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, full_name TEXT DEFAULT '', profession TEXT DEFAULT '', tagline TEXT DEFAULT '', birth_place TEXT DEFAULT '', birth_date TEXT DEFAULT '', residence TEXT DEFAULT '', about TEXT DEFAULT '', skills TEXT DEFAULT '', experience TEXT DEFAULT '[]', projects TEXT DEFAULT '[]', socials TEXT DEFAULT '{}', gmail TEXT DEFAULT '', whatsapp TEXT DEFAULT '', photo TEXT DEFAULT '', updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, package TEXT NOT NULL DEFAULT 'PREMIUM', amount INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', note TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, mime TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_attempts (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL)`,
];
let migrated = false;

async function migrate(db, env) {
  if (migrated) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  const inst = await db.prepare(`SELECT value FROM settings WHERE key='installed'`).first();
  if (!inst) {
    const t = now();
    const defaults = {
      installed: t, premium_price: '149000', price_label: 'sekali bayar', admin_wa: '6281234567890',
      payment_info: 'Transfer ke:\nBCA 1234567890 a.n. CLAYWEBCARD\nDANA / OVO / GoPay 081234567890',
      site_tagline: 'Identitas digital yang berkelas.',
    };
    const st = [];
    for (const [k, v] of Object.entries(defaults)) st.push(db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)').bind(k, v));
    const adminPw = env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS;
    st.push(db.prepare(`INSERT OR IGNORE INTO users(username,email,password_hash,role,plan,premium_since,created_at) VALUES(?,?,?,?,?,?,?)`)
      .bind(DEFAULT_ADMIN_USER, 'admin@claywebcard.com', await hashPassword(adminPw), 'admin', 'premium', t, t));
    if (SEED_DEMO) st.push(db.prepare(`INSERT OR IGNORE INTO users(username,email,password_hash,role,plan,premium_since,created_at) VALUES(?,?,?,?,?,?,?)`)
      .bind('demo', 'demo@claywebcard.com', await hashPassword('demo12345'), 'member', 'premium', t, t));
    await db.batch(st);
    const admin = await db.prepare(`SELECT id FROM users WHERE username=?`).bind(DEFAULT_ADMIN_USER).first();
    const ps = [db.prepare(`INSERT OR IGNORE INTO profiles(user_id,full_name,profession,tagline) VALUES(?,?,?,?)`).bind(admin.id, 'Admin CLAYWEBCARD', 'Administrator', 'Pengelola')];
    const demo = SEED_DEMO && await db.prepare(`SELECT id FROM users WHERE username='demo'`).first();
    if (demo) ps.push(db.prepare(`INSERT OR IGNORE INTO profiles(user_id,full_name,profession,tagline,birth_place,birth_date,residence,about,skills,experience,projects,socials,gmail,whatsapp,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(
      demo.id, 'Raka Aditya Pratama', 'Founder & CEO', 'Entrepreneur, Pengusaha, Investor', 'Bandung', '1994-08-17', 'Jakarta Selatan, DKI Jakarta',
      'Saya membangun dan mengembangkan bisnis di bidang kuliner dan retail sejak 2016. Fokus saya adalah menciptakan brand lokal yang rapi secara sistem, kuat secara pemasaran, dan bisa tumbuh berkelanjutan.\n\nSaat ini saya juga aktif sebagai mentor UMKM dan pembicara di berbagai komunitas bisnis.',
      'Kepemimpinan, Strategi Bisnis, Branding, Negosiasi, Digital Marketing, Manajemen Keuangan',
      JSON.stringify([{ title: 'Founder & CEO', company: 'Kopi Senja Group', period: '2019 — Sekarang', desc: 'Membangun jaringan 12 gerai kopi di Jabodetabek.' }, { title: 'Business Development Manager', company: 'PT Niaga Nusantara', period: '2016 — 2019', desc: 'Memimpin ekspansi kemitraan ritel ke 5 kota.' }]),
      JSON.stringify([{ title: 'Kopi Senja', desc: 'Brand kopi lokal dengan sistem waralaba.', link: 'https://example.com' }, { title: 'Kelas Bisnis UMKM', desc: 'Program mentoring 8 minggu untuk pelaku usaha.', link: '' }]),
      JSON.stringify({ instagram: 'rakaaditya', linkedin: 'rakaaditya', tiktok: 'rakaaditya', website: 'https://example.com' }),
      'rakaaditya@gmail.com', '6281234567890', t));
    await db.batch(ps);
  }
  migrated = true;
}

/* ---------------- konteks permintaan ---------------- */
function parseCookies(h) {
  const o = {}; String(h || '').split(/;\s*/).forEach((p) => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); }); return o;
}

class Ctx {
  constructor(req, env) {
    this.req = req; this.env = env; this.db = env.DB; this.url = new URL(req.url);
    this.origin = this.url.origin; this.cookies = parseCookies(req.headers.get('Cookie'));
    this.setCookies = []; this.user = null; this.settings = null; this.form = null;
    this.secure = this.url.protocol === 'https:';
    this.csrf = this.cookies.cwc_csrf && /^[a-f0-9]{32}$/.test(this.cookies.cwc_csrf) ? this.cookies.cwc_csrf : null;
    if (!this.csrf) { this.csrf = randHex(16); this.cookie('cwc_csrf', this.csrf, { maxAge: 60 * 60 * 24 * 30 }); }
    this.flashes = json(this.cookies.cwc_flash ? decodeURIComponent(escape(atob(this.cookies.cwc_flash))) : '[]', []);
    if (this.cookies.cwc_flash) this.cookie('cwc_flash', '', { maxAge: 0 });
    this.newFlashes = [];
  }
  cookie(name, val, { maxAge, httpOnly = true } = {}) {
    let c = `${name}=${encodeURIComponent(val)}; Path=/; SameSite=Lax`;
    if (maxAge !== undefined) c += `; Max-Age=${maxAge}`;
    if (httpOnly) c += '; HttpOnly';
    if (this.secure) c += '; Secure';
    this.setCookies.push(c);
  }
  flash(type, msg) { this.newFlashes.push([type, msg]); }
  link(path = '/') { return this.origin + path; }
  cardUrl(username, page = '') { return this.origin + '/u/' + encodeURIComponent(username) + (page ? '/' + page : ''); }
  setting(k, d = '') { return this.settings?.[k] ?? d; }
  async loadSettings() {
    const { results } = await this.db.prepare('SELECT key,value FROM settings').all();
    this.settings = Object.fromEntries(results.map((r) => [r.key, r.value]));
  }
  async loadUser() {
    const sid = this.cookies.cwc_sess;
    if (!sid || !/^[a-f0-9]{64}$/.test(sid)) return;
    const u = await this.db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?`).bind(sid, Date.now()).first();
    if (u && u.status === 'active') { this.user = u; this.sid = sid; }
  }
  async getForm() {
    if (!this.form) this.form = await this.req.formData();
    return this.form;
  }
  async post(k, d = '') { const v = (await this.getForm()).get(k); return typeof v === 'string' ? v.trim() : d; }
  async csrfOk() { const t = (await this.getForm()).get('_csrf'); return typeof t === 'string' && t === this.csrf; }
  csrfField() { return `<input type="hidden" name="_csrf" value="${e(this.csrf)}">`; }
  finalize(res) {
    if (this.newFlashes.length) this.cookie('cwc_flash', btoa(unescape(encodeURIComponent(JSON.stringify(this.newFlashes)))), { maxAge: 120 });
    const h = new Headers(res.headers);
    for (const c of this.setCookies) h.append('Set-Cookie', c);
    h.set('X-Content-Type-Options', 'nosniff'); h.set('X-Frame-Options', 'SAMEORIGIN'); h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    return new Response(res.body, { status: res.status, headers: h });
  }
}

const html = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
const redirect = (to) => new Response(null, { status: 303, headers: { Location: to } });

async function loginUser(ctx, u) {
  const sid = randHex(32);
  await ctx.db.batch([
    ctx.db.prepare('INSERT INTO sessions(id,user_id,expires_at) VALUES(?,?,?)').bind(sid, u.id, Date.now() + SESSION_DAYS * 864e5),
    ctx.db.prepare('UPDATE users SET last_login=? WHERE id=?').bind(now(), u.id),
    ctx.db.prepare('DELETE FROM sessions WHERE expires_at<?').bind(Date.now()),
  ]);
  ctx.cookie('cwc_sess', sid, { maxAge: SESSION_DAYS * 86400 });
}

async function getProfile(ctx, userId) {
  let p = await ctx.db.prepare('SELECT * FROM profiles WHERE user_id=?').bind(userId).first();
  if (!p) { await ctx.db.prepare('INSERT INTO profiles(user_id) VALUES(?)').bind(userId).run(); p = await ctx.db.prepare('SELECT * FROM profiles WHERE user_id=?').bind(userId).first(); }
  p.experience_list = json(p.experience, []); p.projects_list = json(p.projects, []); p.socials_list = json(p.socials, {});
  p.skills_list = splitList(p.skills); p.tags_list = splitList(p.tagline);
  return p;
}
const findUser = (ctx, username) => ctx.db.prepare('SELECT * FROM users WHERE username=?').bind(username).first();
const userById = (ctx, id) => ctx.db.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
const isPremium = (u) => u.plan === 'premium' && u.status === 'active';
const photoUrl = (p) => (p.photo ? '/photo/' + p.photo : '');

function completeness(p) {
  const f = ['full_name', 'profession', 'tagline', 'birth_date', 'residence', 'about', 'skills', 'gmail', 'whatsapp', 'photo'];
  let n = f.filter((k) => String(p[k] || '').trim()).length;
  if (p.experience_list.length) n++; if (p.projects_list.length) n++; if (Object.values(p.socials_list).some(Boolean)) n++;
  return Math.round((n / (f.length + 3)) * 100);
}

/* ---------------- layout ---------------- */
function brandLogo() { return `<a class="brand" href="/">${brandMark()}<span class="brand-word">CLAY<span>WEBCARD</span></span></a>`; }

function page(ctx, title, body, opt = {}) {
  const u = ctx.user, desc = opt.desc || 'CLAYWEBCARD — portofolio online & kartu nama digital premium.';
  const og = opt.ogImage || ctx.link('/assets/img/og-image.png');
  const nav = opt.nav === false ? '' : `
<header class="topbar"><div class="wrap topbar-in">${brandLogo()}
  <button class="nav-toggle" aria-label="Menu" aria-expanded="false" data-nav-toggle><span></span><span></span></button>
  <nav class="nav" data-nav>${u ? `
    <a href="/dashboard">Dashboard</a><a href="/edit">Edit Profil</a>${u.role === 'admin' ? '<a href="/admin">Admin</a>' : ''}<a href="/account">Akun</a>
    <form method="post" action="/logout" class="inline">${ctx.csrfField()}<button class="btn btn-ghost btn-sm">Keluar</button></form>` : `
    <a href="/#fitur">Fitur</a><a href="/#paket">Paket</a><a href="/login">Masuk</a><a class="btn btn-gold btn-sm" href="/register">Daftar</a>`}
  </nav></div></header>`;
  const fl = ctx.flashes.length ? `<div class="flashes wrap">${ctx.flashes.map(([t, m]) => `<div class="flash flash-${e(t)}" role="status">${e(m)}</div>`).join('')}</div>` : '';
  const scripts = (opt.scripts || []).map((s) => `<script src="/assets/js/${s}"></script>`).join('');
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)} · CLAYWEBCARD</title><meta name="description" content="${e(desc)}"><meta name="theme-color" content="#0B0B0C">
<meta property="og:title" content="${e(title)} · CLAYWEBCARD"><meta property="og:description" content="${e(desc)}"><meta property="og:image" content="${e(og)}"><meta property="og:type" content="website">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
<link rel="stylesheet" href="/assets/css/style.css?v=2"></head>
<body class="${e(opt.body || '')}">${nav}${fl}<main>${body}</main>
${opt.footer === false ? '' : `<footer class="footer"><div class="wrap footer-in">${brandLogo()}<p class="muted small">&copy; ${new Date().getFullYear()} CLAYWEBCARD. ${e(ctx.setting('site_tagline'))}</p></div></footer>`}
${scripts}<script src="/assets/js/app.js?v=2"></script></body></html>`;
}

function unavailable(ctx, msg = 'Kartu ini belum aktif atau tidak ditemukan.') {
  return html(page(ctx, 'Kartu tidak tersedia', `<section class="wrap narrow center pad-xl"><div class="panel center">${brandMark('brand-mark lg')}<h1 class="h2">Kartu tidak tersedia</h1><p class="muted">${e(msg)}</p><a class="btn btn-gold" href="/">Buat kartu Anda</a></div></section>`), 404);
}

function webcardHtml(p, qrUrl, id = 'wc', flip = true) {
  const name = p.full_name || 'Nama Anda', tags = p.tags_list || splitList(p.tagline);
  return `<div class="wc" id="${e(id)}" ${flip ? 'data-flip tabindex="0" role="button" aria-label="Balik kartu"' : ''}><div class="wc-inner">
  <div class="wc-face wc-front">
    <div class="wc-top"><span class="wc-brand"><b>CLAY WEBCARD</b></span><span class="wc-chip" aria-hidden="true"></span></div>
    <div><p class="wc-name">${e(name)}</p>${p.profession ? `<div class="wc-role">${e(p.profession)}</div>` : ''}</div>
    <div class="wc-bottom"><span class="wc-tag">${e(tags.slice(0, 3).join(' · '))}</span>${brandMark('wc-mark')}</div>
  </div>
  <div class="wc-face wc-back">
    <div class="wc-qr" data-qr="${e(qrUrl)}"></div>
    <div><h3>${e(name)}</h3><p>Pindai kode QR untuk melihat profil, portofolio, dan kontak lengkap.</p>
      <span class="wc-url">${e(qrUrl.replace(/^https?:\/\//, ''))}</span><span class="wc-brand"><b>CLAY WEBCARD</b></span></div>
  </div></div></div>`;
}

function namecardHtml(p) {
  const soc = Object.entries(p.socials_list).filter(([k, v]) => v && NETWORKS[k]).slice(0, 3);
  return `<div class="nc-wrap"><div class="nc"><div>
    <p class="nc-name">${e(p.full_name || 'Nama Anda')}</p><p class="nc-tag">${e(p.tags_list.slice(0, 3).join(' · '))}</p><div class="nc-line"></div>
    <ul class="nc-list">${p.birth_date ? `<li>${icon('cake')}${e((p.birth_place ? p.birth_place + ', ' : '') + tanggalId(p.birth_date))}</li>` : ''}
    ${soc.map(([k, v]) => `<li>${icon(k)}${e(socialHandle(k, v))}</li>`).join('')}</ul>
  </div><div class="nc-side">${brandMark()}<small>CLAYWEBCARD</small></div></div></div>`;
}

function cardSwitcher(username, active) {
  const items = [['', 'user', 'Portofolio'], ['webcard', 'qrcode', 'WebCard'], ['kartu', 'idcard', 'Kartu Nama']];
  return `<div class="btn-row no-print" style="justify-content:center">${items.map(([pg, ic, l]) => `<a class="btn ${pg === active ? 'btn-gold' : 'btn-ghost'} btn-sm" href="/u/${encodeURIComponent(username)}${pg ? '/' + pg : ''}">${icon(ic)} ${l}</a>`).join('')}</div>`;
}

/* ---------------- halaman ---------------- */
async function homePage(ctx) {
  const price = ctx.setting('premium_price', '149000');
  const demo = await findUser(ctx, 'demo');
  const dp = demo ? await getProfile(ctx, demo.id) : { full_name: 'Raka Aditya Pratama', profession: 'Founder & CEO', tags_list: ['Entrepreneur', 'Pengusaha'] };
  const demoUrl = ctx.cardUrl('demo');
  return html(page(ctx, 'Portofolio & Kartu Nama Digital Premium', `
<section class="hero"><div class="wrap hero-grid"><div>
  <span class="eyebrow">Portofolio · WebCard · Kartu Nama</span>
  <h1>Identitas digital<br><span class="gold-text">yang berkelas.</span></h1>
  <p class="lead">Satu tautan untuk memperkenalkan diri Anda secara profesional: foto, profil, pengalaman, project, keahlian, media sosial, dan kontak — lengkap dengan WebCard ber-QR yang siap dibagikan.</p>
  <div class="btn-row"><a class="btn btn-gold" href="/register">Buat Kartu Saya ${icon('arrow-right')}</a>${demo ? `<a class="btn btn-outline" href="${e(demoUrl)}">Lihat Contoh</a>` : ''}</div>
  <div class="hero-meta"><div><b>${e(rupiah(price))}</b>Paket Premium</div><div><b>QR</b>Siap dipindai</div><div><b>24/7</b>Online</div></div>
</div><div class="hero-card">${webcardHtml(dp, demoUrl, 'wc-hero')}</div></div></section>

<section class="section" id="fitur"><div class="wrap">
  <div class="section-head"><span class="eyebrow">Yang Anda dapatkan</span><h2>Tiga cara tampil profesional</h2><p class="muted">Semua dikelola dari satu dashboard. Ubah data kapan saja, kartu Anda langsung ikut diperbarui.</p></div>
  <div class="grid-3">
    <div class="feature"><div class="fi">${icon('user')}</div><h3>Portofolio Online</h3><p>Halaman profil dengan foto utama, header nama &amp; profesi, tagline, tanggal lahir, tempat tinggal, pengalaman, project, skill, about me, media sosial, Gmail, dan WhatsApp.</p></div>
    <div class="feature"><div class="fi">${icon('qrcode')}</div><h3>WebCard Premium</h3><p>Kartu hitam berlis emas. Bagian depan menampilkan nama Anda, bagian belakang berisi kode QR menuju portofolio. Bisa dibalik, dibagikan, dan dicetak.</p></div>
    <div class="feature"><div class="fi">${icon('idcard')}</div><h3>Kartu Nama Digital</h3><p>Versi ringkas dan elegan: nama, tanggal lahir, media sosial, dan tagline. Cocok untuk dikirim lewat chat atau dicetak.</p></div>
  </div></div></section>

<section class="section"><div class="wrap"><div class="section-head"><span class="eyebrow">Cara kerja</span><h2>Aktif dalam hitungan menit</h2></div>
  <div class="steps"><div class="step"><h3>Daftar</h3><p>Buat akun dengan username dan password.</p></div><div class="step"><h3>Isi profil</h3><p>Unggah foto dan lengkapi data diri Anda.</p></div>
  <div class="step"><h3>Aktivasi Premium</h3><p>Bayar paket ${e(rupiah(price))}, admin akan mengaktifkan.</p></div><div class="step"><h3>Bagikan</h3><p>Kirim tautan atau tunjukkan QR WebCard Anda.</p></div></div>
</div></section>

<section class="section" id="paket"><div class="wrap"><div class="section-head"><span class="eyebrow">Paket</span><h2>Satu paket, semua fitur</h2></div>
  <div class="price-card"><div class="tier">PREMIUM</div><div class="price">${e(rupiah(price))}</div><small class="muted">${e(ctx.setting('price_label', 'sekali bayar'))}</small>
    <ul class="ticks"><li>${icon('check')} Halaman portofolio online pribadi</li><li>${icon('check')} WebCard hitam-emas dengan kode QR</li><li>${icon('check')} Kartu nama digital</li><li>${icon('check')} Simpan kontak (vCard) sekali klik</li><li>${icon('check')} Ubah data kapan saja</li></ul>
    <a class="btn btn-gold btn-block" href="${ctx.user ? '/dashboard' : '/register'}">Pilih Premium</a></div>
</div></section>`, { scripts: ['qrcode.js'] }));
}

function authShell(ctx, title, sub, inner, foot) {
  return html(page(ctx, title, `<section class="auth"><div class="narrow" style="margin:auto"><div class="panel">${brandMark('brand-mark lg')}<h1>${e(title)}</h1><p class="sub">${e(sub)}</p>${inner}<p class="auth-foot">${foot}</p></div></div></section>`));
}

async function loginPage(ctx) {
  if (ctx.user) return redirect('/dashboard');
  let next = ctx.url.searchParams.get('next') || '';
  let error = '', login = '';
  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    next = await ctx.post('next'); login = await ctx.post('login'); const pass = (await ctx.getForm()).get('password') || '';
    const ip = ctx.req.headers.get('CF-Connecting-IP') || 'local';
    const lf = await ctx.db.prepare('SELECT * FROM login_attempts WHERE k=?').bind(ip).first();
    if (lf && lf.n >= 5 && Date.now() - lf.t < 300000) error = 'Terlalu banyak percobaan. Coba lagi dalam 5 menit.';
    else {
      const u = await ctx.db.prepare('SELECT * FROM users WHERE username=? OR email=?').bind(login, login).first();
      if (u && await verifyPassword(pass, u.password_hash)) {
        if (u.status !== 'active') error = 'Akun Anda sedang dinonaktifkan. Hubungi admin.';
        else {
          await ctx.db.prepare('DELETE FROM login_attempts WHERE k=?').bind(ip).run();
          await loginUser(ctx, u);
          ctx.flash('success', `Selamat datang kembali, ${u.username}.`);
          if (/^\/[^/\\]/.test(next)) return redirect(next);
          return redirect(u.role === 'admin' ? '/admin' : '/dashboard');
        }
      } else {
        const n = lf && Date.now() - lf.t < 300000 ? lf.n + 1 : 1;
        await ctx.db.prepare('INSERT OR REPLACE INTO login_attempts(k,n,t) VALUES(?,?,?)').bind(ip, n, Date.now()).run();
        error = 'Username/email atau password salah.';
      }
    }
  }
  if (!/^\/[^/\\]/.test(next)) next = '';
  return authShell(ctx, 'Masuk', 'Kelola portofolio dan WebCard Anda.', `
    ${error ? `<div class="flash flash-error">${e(error)}</div>` : ''}
    <form method="post" action="/login">${ctx.csrfField()}<input type="hidden" name="next" value="${e(next)}">
      <label class="field"><span>Username atau email</span><input type="text" name="login" value="${e(login)}" required autofocus autocomplete="username"></label>
      <label class="field"><span>Password</span><input type="password" name="password" required autocomplete="current-password"></label>
      <button class="btn btn-gold btn-block" type="submit">Masuk</button></form>`,
    `Belum punya akun? <a href="/register">Daftar sekarang</a><br><span class="small">Lupa password? Hubungi admin melalui <a href="${e(waLink(ctx.setting('admin_wa'), 'Halo admin CLAYWEBCARD, saya lupa password akun saya.'))}" target="_blank" rel="noopener">WhatsApp</a>.</span>`);
}

async function registerPage(ctx) {
  if (ctx.user) return redirect('/dashboard');
  const errors = []; const v = { username: '', email: '', full_name: '' };
  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    v.username = (await ctx.post('username')).toLowerCase(); v.email = (await ctx.post('email')).toLowerCase(); v.full_name = await ctx.post('full_name');
    const f = await ctx.getForm(); const pass = String(f.get('password') || ''), pass2 = String(f.get('password2') || '');
    if (!validUsername(v.username)) errors.push('Username 3–24 karakter: huruf kecil, angka, titik, atau garis bawah.');
    if (['admin', 'administrator', 'root', 'demo', 'support', 'claywebcard'].includes(v.username)) errors.push('Username tersebut tidak tersedia.');
    if (!validEmail(v.email)) errors.push('Alamat email tidak valid.');
    if (!v.full_name || v.full_name.length > 80) errors.push('Nama lengkap wajib diisi (maks. 80 karakter).');
    if (pass.length < 8) errors.push('Password minimal 8 karakter.');
    if (pass !== pass2) errors.push('Konfirmasi password tidak sama.');
    if (!errors.length) {
      const { results } = await ctx.db.prepare('SELECT username,email FROM users WHERE username=? OR email=?').bind(v.username, v.email).all();
      for (const r of results) { if (r.username.toLowerCase() === v.username) errors.push('Username sudah digunakan.'); if (r.email.toLowerCase() === v.email) errors.push('Email sudah terdaftar.'); }
    }
    if (!errors.length) {
      const r = await ctx.db.prepare('INSERT INTO users(username,email,password_hash,created_at) VALUES(?,?,?,?)').bind(v.username, v.email, await hashPassword(pass), now()).run();
      const id = r.meta.last_row_id;
      await ctx.db.prepare('INSERT INTO profiles(user_id,full_name,gmail) VALUES(?,?,?)').bind(id, v.full_name, v.email).run();
      await loginUser(ctx, { id });
      ctx.flash('success', 'Akun berhasil dibuat. Lengkapi profil Anda, lalu aktifkan Paket Premium.');
      return redirect('/dashboard');
    }
  }
  return authShell(ctx, 'Buat Akun', 'Mulai bangun identitas digital Anda.', `
    ${errors.map((x) => `<div class="flash flash-error">${e(x)}</div>`).join('')}
    <form method="post" action="/register">${ctx.csrfField()}
      <label class="field"><span>Nama lengkap</span><input type="text" name="full_name" value="${e(v.full_name)}" required maxlength="80" autocomplete="name"></label>
      <label class="field"><span>Username</span><input type="text" name="username" value="${e(v.username)}" required pattern="[a-z0-9._]{3,24}" maxlength="24" autocomplete="username">
        <small class="hint">Akan menjadi alamat kartu Anda: ${e(ctx.url.host)}/u/<b>username</b></small></label>
      <label class="field"><span>Email</span><input type="email" name="email" value="${e(v.email)}" required autocomplete="email"></label>
      <div class="grid-2"><label class="field"><span>Password</span><input type="password" name="password" required minlength="8" autocomplete="new-password"></label>
      <label class="field"><span>Ulangi password</span><input type="password" name="password2" required minlength="8" autocomplete="new-password"></label></div>
      <button class="btn btn-gold btn-block" type="submit">Daftar</button></form>`,
    `Sudah punya akun? <a href="/login">Masuk</a>`);
}

async function logout(ctx) {
  if (ctx.req.method === 'POST' && await ctx.csrfOk()) {
    if (ctx.sid) await ctx.db.prepare('DELETE FROM sessions WHERE id=?').bind(ctx.sid).run();
    ctx.cookie('cwc_sess', '', { maxAge: 0 }); ctx.flash('info', 'Anda telah keluar.');
  }
  return redirect('/login');
}

function csrfFail(ctx) { return html(page(ctx, 'Sesi kedaluwarsa', `<section class="wrap narrow center pad-xl"><div class="panel">Sesi formulir kedaluwarsa. Silakan <a href="javascript:history.back()">kembali</a>, muat ulang halaman, dan coba lagi.</div></section>`), 419); }

function needLogin(ctx) { ctx.flash('info', 'Silakan masuk terlebih dahulu.'); return redirect('/login?next=' + encodeURIComponent(ctx.url.pathname + ctx.url.search)); }

async function accountPage(ctx) {
  const u = ctx.user; if (!u) return needLogin(ctx);
  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const f = await ctx.getForm(); const cur = String(f.get('current') || ''), nw = String(f.get('new') || ''), nw2 = String(f.get('new2') || ''); const email = (await ctx.post('email')).toLowerCase();
    if (!(await verifyPassword(cur, u.password_hash))) ctx.flash('error', 'Password saat ini salah.');
    else if (!validEmail(email)) ctx.flash('error', 'Email tidak valid.');
    else if (nw && nw.length < 8) ctx.flash('error', 'Password baru minimal 8 karakter.');
    else if (nw !== nw2) ctx.flash('error', 'Konfirmasi password baru tidak sama.');
    else if (await ctx.db.prepare('SELECT id FROM users WHERE email=? AND id<>?').bind(email, u.id).first()) ctx.flash('error', 'Email sudah dipakai akun lain.');
    else {
      const st = [ctx.db.prepare('UPDATE users SET email=? WHERE id=?').bind(email, u.id)];
      if (nw) { st.push(ctx.db.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(await hashPassword(nw), u.id)); st.push(ctx.db.prepare('DELETE FROM sessions WHERE user_id=? AND id<>?').bind(u.id, ctx.sid)); }
      await ctx.db.batch(st); ctx.flash('success', 'Pengaturan akun disimpan.');
    }
    return redirect('/account');
  }
  const defaultPw = u.role === 'admin' && await verifyPassword(ctx.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS, u.password_hash);
  return html(page(ctx, 'Akun', `<section class="page"><div class="narrow" style="margin:auto">
    <div class="page-title"><div><span class="eyebrow">Akun</span><h1>Keamanan Akun</h1></div></div>
    ${defaultPw ? '<div class="flash flash-error">Anda masih memakai password admin bawaan. Segera ganti password di bawah ini.</div>' : ''}
    <div class="panel"><dl class="kv" style="margin-bottom:24px"><dt>Username</dt><dd>${e(u.username)}</dd><dt>Peran</dt><dd>${u.role === 'admin' ? 'Admin' : 'Member'}</dd>
      <dt>Paket</dt><dd>${isPremium(u) ? `<span class="badge badge-premium">${icon('crown')} Premium</span>` : '<span class="badge">Gratis</span>'}</dd><dt>Terdaftar</dt><dd>${e(tanggalId(u.created_at))}</dd></dl>
      <form method="post" action="/account">${ctx.csrfField()}
        <label class="field"><span>Email</span><input type="email" name="email" value="${e(u.email)}" required></label>
        <div class="grid-2"><label class="field"><span>Password baru</span><input type="password" name="new" minlength="8" autocomplete="new-password"><small class="hint">Kosongkan jika tidak diganti.</small></label>
        <label class="field"><span>Ulangi password baru</span><input type="password" name="new2" minlength="8" autocomplete="new-password"></label></div>
        <label class="field"><span>Password saat ini (wajib)</span><input type="password" name="current" required autocomplete="current-password"></label>
        <button class="btn btn-gold">Simpan</button></form></div></div></section>`));
}

async function dashboardPage(ctx) {
  const u = ctx.user; if (!u) return needLogin(ctx);
  const p = await getProfile(ctx, u.id); const price = +ctx.setting('premium_price', '149000');
  const order = await ctx.db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 1').bind(u.id).first();
  if (ctx.req.method === 'POST' && (await ctx.post('action')) === 'order') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    if (!isPremium(u) && (!order || order.status !== 'pending')) {
      await ctx.db.prepare('INSERT INTO orders(user_id,package,amount,note,created_at) VALUES(?,?,?,?,?)').bind(u.id, 'PREMIUM', price, cut(await ctx.post('note'), 300), now()).run();
      ctx.flash('success', 'Permintaan aktivasi terkirim. Admin akan memverifikasi pembayaran Anda.');
    }
    return redirect('/dashboard');
  }
  const prem = isPremium(u), comp = completeness(p), cardUrl = ctx.cardUrl(u.username);
  const waMsg = `Halo admin CLAYWEBCARD, saya ingin aktivasi Paket PREMIUM (${rupiah(price)}).\nUsername: ${u.username}\nNama: ${p.full_name}`;
  const links = `<a class="tile" href="${e(cardUrl)}" target="_blank">${icon('user')}<b>Portofolio</b><span>Halaman profil lengkap</span></a>
    <a class="tile" href="${e(cardUrl)}/webcard" target="_blank">${icon('qrcode')}<b>WebCard</b><span>Kartu premium + QR</span></a>
    <a class="tile" href="${e(cardUrl)}/kartu" target="_blank">${icon('idcard')}<b>Kartu Nama</b><span>Versi ringkas</span></a>`;
  let left;
  if (prem) {
    left = `<div class="panel"><div class="panel-head"><h3>Kartu Anda</h3><a class="btn btn-ghost btn-sm" href="/edit">${icon('pen')} Edit profil</a></div>
      <div class="link-tiles">${links}</div><hr class="divider"><span class="label">Tautan untuk dibagikan</span>
      <div class="copy-row"><input type="text" value="${e(cardUrl)}" readonly onclick="this.select()"><button class="btn btn-outline btn-sm" type="button" data-copy="${e(cardUrl)}">${icon('copy')} Salin</button>
      <a class="btn btn-gold btn-sm" href="${e('https://wa.me/?text=' + encodeURIComponent('Kenalan lebih dekat dengan saya: ' + cardUrl))}" target="_blank" rel="noopener">${icon('whatsapp')} Bagikan</a></div></div>`;
  } else {
    let act;
    if (order && order.status === 'pending') {
      act = `<div class="flash flash-info">Permintaan aktivasi #${order.id} sedang diverifikasi admin (dikirim ${e(tanggalId(order.created_at, true))}).</div>
        <a class="btn btn-outline" href="${e(waLink(ctx.setting('admin_wa'), waMsg + '\nNo. permintaan: #' + order.id))}" target="_blank" rel="noopener">${icon('whatsapp')} Konfirmasi ke Admin</a>`;
    } else {
      act = `${order && order.status === 'rejected' ? '<div class="flash flash-error">Permintaan sebelumnya ditolak. Silakan hubungi admin atau ajukan ulang.</div>' : ''}
        <span class="label">Cara pembayaran</span><div class="paybox">${e(ctx.setting('payment_info'))}</div>
        <form method="post" action="/dashboard" style="margin-top:18px">${ctx.csrfField()}<input type="hidden" name="action" value="order">
          <label class="field"><span>Catatan pembayaran (opsional)</span><input type="text" name="note" maxlength="300" placeholder="Contoh: Sudah transfer via BCA a.n. Budi, 26/11"></label>
          <div class="btn-row"><button class="btn btn-gold" type="submit">${icon('crown')} Saya sudah bayar — Ajukan aktivasi</button>
          <a class="btn btn-outline" href="${e(waLink(ctx.setting('admin_wa'), waMsg))}" target="_blank" rel="noopener">${icon('whatsapp')} Tanya Admin</a></div></form>`;
    }
    left = `<div class="panel" style="border-color:var(--line-2)"><div class="panel-head"><div><span class="eyebrow">Paket Premium</span><h3>${e(rupiah(price))} <small class="muted" style="font-family:var(--sans);font-size:.8rem">${e(ctx.setting('price_label'))}</small></h3></div><span class="badge badge-premium">${icon('crown')} Premium</span></div>
      <p class="muted">WebCard, Kartu Nama, dan halaman Portofolio Anda dapat diakses publik setelah Paket Premium aktif. Sementara itu Anda tetap bisa mengisi profil dan melihat pratinjau.</p>${act}</div>
      <div class="panel"><div class="panel-head"><h3>Pratinjau</h3></div><div class="link-tiles">${links}</div><p class="hint">Pratinjau hanya terlihat oleh Anda selama paket belum aktif.</p></div>`;
  }
  return html(page(ctx, 'Dashboard', `<section class="page"><div class="wrap">
    <div class="page-title"><div><span class="eyebrow">Dashboard</span><h1>Halo, ${e(p.full_name || u.username)}</h1></div>
      <div>${prem ? `<span class="badge badge-premium">${icon('crown')} Premium aktif</span>` : '<span class="badge">Paket gratis</span>'}</div></div>
    <div class="dash"><div class="stack">${left}</div><div class="stack">
      <div class="panel"><div class="panel-head"><h3>Kelengkapan profil</h3><b class="gold">${comp}%</b></div><div class="progress"><i style="width:${comp}%"></i></div>
        <p class="hint">Profil yang lengkap terlihat lebih meyakinkan.</p><a class="btn btn-outline btn-block" style="margin-top:14px" href="/edit">${icon('pen')} Lengkapi profil</a></div>
      ${prem ? `<div class="panel center"><span class="label">QR Portofolio</span><div class="mini-qr" data-qr="${e(cardUrl)}"></div><p class="hint">Pindai untuk membuka halaman Anda.</p></div>` : ''}
    </div></div></div></section>`, { scripts: ['qrcode.js'] }));
}

function sniffImage(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp';
  return null;
}

async function editPage(ctx) {
  const me = ctx.user; if (!me) return needLogin(ctx);
  let target = me;
  const qUser = ctx.url.searchParams.get('user');
  if (qUser && me.role === 'admin') target = (await userById(ctx, +qUser)) || me;
  const uid = target.id, self = '/edit' + (uid !== me.id ? '?user=' + uid : '');
  const p = await getProfile(ctx, uid);

  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const f = await ctx.getForm(); const g = (k) => String(f.get(k) || '').trim();
    const all = (k) => f.getAll(k).map((x) => String(x));
    const exp = [], et = all('exp_title[]'), ec = all('exp_company[]'), ep = all('exp_period[]'), ed = all('exp_desc[]');
    et.forEach((t, i) => { const r = { title: cut(t, 100), company: cut(ec[i], 100), period: cut(ep[i], 60), desc: cut(ed[i], 600) }; if (r.title || r.company) exp.push(r); });
    const proj = [], pt = all('pj_title[]'), pd = all('pj_desc[]'), pl = all('pj_link[]');
    pt.forEach((t, i) => { const l = cut(pl[i], 300); const r = { title: cut(t, 100), desc: cut(pd[i], 600), link: l ? safeUrl(l) : '' }; if (r.title) proj.push(r); });
    const soc = {}; for (const k of Object.keys(NETWORKS)) { const v = cut(f.get(`soc[${k}]`), 200); if (v) soc[k] = v; }
    let birth = g('birth_date'); if (birth && !/^\d{4}-\d{2}-\d{2}$/.test(birth)) birth = '';
    let gmail = g('gmail'); if (gmail && !validEmail(gmail)) { ctx.flash('error', 'Alamat Gmail/email tidak valid.'); gmail = p.gmail; }

    let photo = p.photo; const st = [];
    const file = f.get('photo');
    if (file && typeof file === 'object' && file.size > 0) {
      const buf = new Uint8Array(await file.arrayBuffer());
      const mime = sniffImage(buf);
      if (!mime) ctx.flash('error', 'Format foto harus JPG, PNG, atau WEBP.');
      else if (buf.length > MAX_PHOTO_BYTES) ctx.flash('error', 'Ukuran foto terlalu besar (maks. 1,5 MB).');
      else {
        const id = randHex(12);
        st.push(ctx.db.prepare('INSERT INTO photos(id,user_id,mime,data,created_at) VALUES(?,?,?,?,?)').bind(id, uid, mime, b64(buf), now()));
        if (photo) st.push(ctx.db.prepare('DELETE FROM photos WHERE id=?').bind(photo));
        photo = id;
      }
    } else if (f.get('remove_photo')) {
      if (photo) st.push(ctx.db.prepare('DELETE FROM photos WHERE id=?').bind(photo));
      photo = '';
    }
    st.push(ctx.db.prepare(`UPDATE profiles SET full_name=?,profession=?,tagline=?,birth_place=?,birth_date=?,residence=?,about=?,skills=?,experience=?,projects=?,socials=?,gmail=?,whatsapp=?,photo=?,updated_at=? WHERE user_id=?`).bind(
      cut(g('full_name'), 80), cut(g('profession'), 80), cut(g('tagline'), 160), cut(g('birth_place'), 60), birth, cut(g('residence'), 120), cut(g('about'), 3000), cut(g('skills'), 600),
      JSON.stringify(exp), JSON.stringify(proj), JSON.stringify(soc), gmail, normalizeWa(g('whatsapp')), photo, now(), uid));
    await ctx.db.batch(st);
    ctx.flash('success', 'Profil berhasil disimpan.');
    return redirect(self);
  }

  const ph = photoUrl(p);
  const expItem = (x = {}) => `<div class="repeat-item"><button type="button" class="btn btn-ghost btn-xs rm" data-repeat-remove aria-label="Hapus">${icon('close')}</button>
    <div class="grid-2"><label class="field"><span>Jabatan</span><input type="text" name="exp_title[]" value="${e(x.title)}"></label><label class="field"><span>Perusahaan / organisasi</span><input type="text" name="exp_company[]" value="${e(x.company)}"></label></div>
    <label class="field"><span>Periode</span><input type="text" name="exp_period[]" value="${e(x.period)}" placeholder="2019 — Sekarang"></label>
    <label class="field"><span>Deskripsi</span><textarea name="exp_desc[]" rows="2">${e(x.desc)}</textarea></label></div>`;
  const pjItem = (x = {}) => `<div class="repeat-item"><button type="button" class="btn btn-ghost btn-xs rm" data-repeat-remove aria-label="Hapus">${icon('close')}</button>
    <div class="grid-2"><label class="field"><span>Nama project</span><input type="text" name="pj_title[]" value="${e(x.title)}"></label><label class="field"><span>Tautan (opsional)</span><input type="text" name="pj_link[]" value="${e(x.link)}" placeholder="https://"></label></div>
    <label class="field"><span>Deskripsi</span><textarea name="pj_desc[]" rows="2">${e(x.desc)}</textarea></label></div>`;

  return html(page(ctx, 'Edit Profil', `<section class="page"><div class="wrap">
  <div class="page-title"><div><span class="eyebrow">Profil${uid !== me.id ? ' · ' + e(target.username) : ''}</span><h1>Edit Profil</h1></div>
    <div class="btn-row"><a class="btn btn-ghost btn-sm" href="${e(ctx.cardUrl(target.username))}" target="_blank">${icon('eye')} Lihat halaman</a></div></div>
  <form method="post" action="${e(self)}" enctype="multipart/form-data" class="editor">${ctx.csrfField()}
    <nav class="editor-side"><a href="#s-header">Header</a><a href="#s-foto">Foto utama</a><a href="#s-data">Data diri</a><a href="#s-about">About me</a><a href="#s-exp">Pengalaman</a><a href="#s-proj">Project</a><a href="#s-skill">Skill</a><a href="#s-contact">Kontak</a><a href="#s-social">Media sosial</a></nav>
    <div class="stack">
      <section class="panel" id="s-header"><div class="panel-head"><h3>Header</h3></div>
        <label class="field"><span>Nama lengkap</span><input type="text" name="full_name" value="${e(p.full_name)}" maxlength="80" required></label>
        <div class="grid-2"><label class="field"><span>Profesi</span><input type="text" name="profession" value="${e(p.profession)}" maxlength="80" placeholder="Founder & CEO"></label>
        <label class="field"><span>Tagline</span><input type="text" name="tagline" value="${e(p.tagline)}" maxlength="160" placeholder="Entrepreneur, Pengusaha, Investor"><small class="hint">Pisahkan dengan koma.</small></label></div></section>
      <section class="panel" id="s-foto"><div class="panel-head"><h3>Foto utama</h3></div><div class="photo-pick">
        <div class="photo-prev" id="photoPrev" style="${ph ? `background-image:url(${e(ph)})` : ''}">${ph ? '' : e(initials(p.full_name))}</div>
        <div><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" data-photo-input="#photoPrev" data-resize="800x1000"><small class="hint">JPG/PNG/WEBP. Otomatis dipotong rasio 4:5 dan dikompres.</small>
        ${ph ? '<label class="check" style="margin-top:12px"><input type="checkbox" name="remove_photo" value="1"> Hapus foto</label>' : ''}</div></div></section>
      <section class="panel" id="s-data"><div class="panel-head"><h3>Data diri</h3></div>
        <div class="grid-2"><label class="field"><span>Tempat lahir</span><input type="text" name="birth_place" value="${e(p.birth_place)}" maxlength="60" placeholder="Bandung"></label>
        <label class="field"><span>Tanggal lahir</span><input type="date" name="birth_date" value="${e(p.birth_date)}"></label></div>
        <label class="field"><span>Tempat tinggal</span><input type="text" name="residence" value="${e(p.residence)}" maxlength="120" placeholder="Jakarta Selatan, DKI Jakarta"></label></section>
      <section class="panel" id="s-about"><div class="panel-head"><h3>About me</h3></div><label class="field"><textarea name="about" rows="6" maxlength="3000" placeholder="Ceritakan singkat tentang diri, bisnis, dan nilai yang Anda bawa.">${e(p.about)}</textarea></label></section>
      <section class="panel" id="s-exp" data-repeat data-template="#tplExp"><div class="panel-head"><h3>Pengalaman</h3><button type="button" class="btn btn-outline btn-sm" data-repeat-add>${icon('plus')} Tambah</button></div><div data-repeat-list>${p.experience_list.map(expItem).join('')}</div></section>
      <section class="panel" id="s-proj" data-repeat data-template="#tplProj"><div class="panel-head"><h3>Project</h3><button type="button" class="btn btn-outline btn-sm" data-repeat-add>${icon('plus')} Tambah</button></div><div data-repeat-list>${p.projects_list.map(pjItem).join('')}</div></section>
      <section class="panel" id="s-skill"><div class="panel-head"><h3>Skill</h3></div><label class="field"><textarea name="skills" rows="3" maxlength="600" placeholder="Kepemimpinan, Negosiasi, Digital Marketing">${e(p.skills)}</textarea><small class="hint">Pisahkan dengan koma.</small></label></section>
      <section class="panel" id="s-contact"><div class="panel-head"><h3>Kontak</h3></div><div class="grid-2">
        <label class="field"><span>Gmail</span><div class="input-ico">${icon('mail')}<input type="email" name="gmail" value="${e(p.gmail)}" placeholder="nama@gmail.com"></div></label>
        <label class="field"><span>WhatsApp</span><div class="input-ico">${icon('whatsapp')}<input type="tel" name="whatsapp" value="${e(p.whatsapp ? '+' + p.whatsapp : '')}" placeholder="0812xxxxxxxx"></div></label></div></section>
      <section class="panel social-grid" id="s-social"><div class="panel-head"><h3>Media sosial</h3><span class="hint" style="margin:0">Isi username atau tautan lengkap.</span></div><div class="grid-2">
        ${Object.entries(NETWORKS).map(([k, [l]]) => `<label class="field"><span>${e(l)}</span><div class="input-ico">${icon(k)}<input type="text" name="soc[${k}]" value="${e(p.socials_list[k])}" placeholder="${k === 'website' ? 'domainanda.com' : 'username'}"></div></label>`).join('')}</div></section>
      <div class="savebar"><a class="btn btn-ghost" href="${uid !== me.id ? '/admin?tab=members' : '/dashboard'}">Batal</a><button class="btn btn-gold" type="submit">Simpan Profil</button></div>
    </div></form></div></section>
  <template id="tplExp">${expItem()}</template><template id="tplProj">${pjItem()}</template>`));
}

/* ---- halaman publik kartu ---- */
async function loadCard(ctx, username) {
  const owner = await findUser(ctx, String(username || '').toLowerCase());
  if (!owner) return { error: unavailable(ctx) };
  const v = ctx.user, canPreview = v && (v.id === owner.id || v.role === 'admin'), live = isPremium(owner);
  if (!live && !canPreview) return { error: unavailable(ctx, 'Kartu ini belum aktif. Pemilik kartu perlu mengaktifkan Paket Premium.') };
  return { owner, p: await getProfile(ctx, owner.id), preview: !live, cardUrl: ctx.cardUrl(owner.username) };
}
const previewBar = (pv) => (pv ? '<div class="preview-bar">Mode pratinjau — halaman ini akan tampil publik setelah Paket Premium aktif.</div>' : '');

async function cardPage(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, preview, cardUrl } = c, ph = photoUrl(p), title = p.full_name || owner.username;
  const soc = Object.entries(p.socials_list).filter(([k, v]) => v && NETWORKS[k]);
  const bd = [p.birth_place, tanggalId(p.birth_date)].filter(Boolean).join(', ');
  const sec = (t, b) => `<section class="pf-sec"><h2>${t}</h2>${b}</section>`;
  return html(page(ctx, title, `${previewBar(preview)}
<article class="profile"><header class="pf-hero">
  <div class="pf-photo"><div style="${ph ? `background-image:url(${e(ph)})` : ''}">${ph ? '' : e(initials(title))}</div></div>
  <h1 class="pf-name">${e(title)}</h1>${p.profession ? `<div class="pf-prof">${e(p.profession)}</div>` : ''}
  ${p.tags_list.length ? `<div class="tags">${p.tags_list.map((t) => `<span class="tag">${e(t)}</span>`).join('')}</div>` : ''}
  <div class="pf-actions">${p.whatsapp ? `<a class="btn btn-gold" href="${e(waLink(p.whatsapp, `Halo ${title}, saya melihat profil Anda di CLAYWEBCARD.`))}" target="_blank" rel="noopener">${icon('whatsapp')} Hubungi</a>` : ''}
    <a class="btn btn-outline" href="${e(cardUrl)}/vcf">${icon('download')} Simpan Kontak</a>
    <button class="btn btn-ghost" type="button" data-share="${e(cardUrl)}" data-title="${e(title)}">${icon('share')} Bagikan</button></div>
</header><div class="pf-body">
  ${sec('Informasi', `<div class="info-grid">
    ${bd ? `<div class="info"><span class="ib">${icon('cake')}</span><div><small>Tempat, tanggal lahir</small><b>${e(bd)}</b></div></div>` : ''}
    ${p.residence ? `<div class="info"><span class="ib">${icon('location')}</span><div><small>Tempat tinggal</small><b>${e(p.residence)}</b></div></div>` : ''}
    ${p.gmail ? `<a class="info" href="mailto:${e(p.gmail)}"><span class="ib">${icon('mail')}</span><div><small>Gmail</small><b>${e(p.gmail)}</b></div></a>` : ''}
    ${p.whatsapp ? `<a class="info" href="${e(waLink(p.whatsapp))}" target="_blank" rel="noopener"><span class="ib">${icon('whatsapp')}</span><div><small>WhatsApp</small><b>${e(prettyWa(p.whatsapp))}</b></div></a>` : ''}
  </div>`)}
  ${p.about.trim() ? sec('About Me', `<p class="about">${e(p.about)}</p>`) : ''}
  ${p.experience_list.length ? sec('Pengalaman', `<div class="timeline">${p.experience_list.map((x) => `<div class="tl"><h3>${e(x.title)}</h3><div class="meta">${e([x.company, x.period].filter(Boolean).join(' · '))}</div>${x.desc ? `<p>${e(x.desc)}</p>` : ''}</div>`).join('')}</div>`) : ''}
  ${p.projects_list.length ? sec('Project', `<div class="projects">${p.projects_list.map((x) => `<div class="project"><h3>${e(x.title)}</h3>${x.desc ? `<p>${e(x.desc)}</p>` : ''}${x.link ? `<a href="${e(safeUrl(x.link))}" target="_blank" rel="noopener nofollow">Kunjungi ${icon('external')}</a>` : ''}</div>`).join('')}</div>`) : ''}
  ${p.skills_list.length ? sec('Skill', `<div class="skills">${p.skills_list.map((s) => `<span class="skill">${e(s)}</span>`).join('')}</div>`) : ''}
  ${soc.length ? sec('Media Sosial', `<div class="socials">${soc.map(([k, v]) => `<a class="soc" href="${e(socialUrl(k, v))}" target="_blank" rel="noopener nofollow">${icon(k)} ${e(k === 'website' ? socialHandle(k, v) : NETWORKS[k][0])}</a>`).join('')}</div>`) : ''}
  <section class="pf-sec">${cardSwitcher(owner.username, '')}</section>
</div></article>`, { desc: [p.profession, p.about.slice(0, 140)].filter(Boolean).join(' — '), ogImage: ph ? ctx.link(ph) : null }));
}

async function webcardPage(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, preview, cardUrl } = c, title = p.full_name || owner.username;
  return html(page(ctx, 'WebCard ' + title, `${previewBar(preview)}<section class="wc-stage wrap">${webcardHtml(p, cardUrl, 'wc-main')}
    <div class="wc-hint">${icon('rotate')} Ketuk kartu untuk membalik</div>
    <div class="wc-tools btn-row" style="justify-content:center"><button class="btn btn-outline btn-sm" type="button" data-flip-btn="#wc-main">${icon('rotate')} Balik</button>
      <button class="btn btn-ghost btn-sm" type="button" data-copy="${e(cardUrl)}">${icon('copy')} Salin tautan</button>
      <button class="btn btn-ghost btn-sm" type="button" data-share="${e(cardUrl)}/webcard">${icon('share')} Bagikan</button>
      <button class="btn btn-ghost btn-sm" type="button" onclick="window.print()">${icon('download')} Cetak / PDF</button></div>
    <div style="margin-top:34px">${cardSwitcher(owner.username, 'webcard')}</div></section>`, { desc: 'WebCard premium ' + title, scripts: ['qrcode.js'] }));
}

async function namecardPage(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, preview, cardUrl } = c, title = p.full_name || owner.username;
  return html(page(ctx, 'Kartu Nama ' + title, `${previewBar(preview)}<section class="wc-stage wrap">${namecardHtml(p)}
    <div class="wc-tools btn-row" style="justify-content:center"><a class="btn btn-outline btn-sm" href="${e(cardUrl)}">${icon('user')} Profil lengkap</a>
      <button class="btn btn-ghost btn-sm" type="button" data-share="${e(cardUrl)}/kartu">${icon('share')} Bagikan</button>
      <button class="btn btn-ghost btn-sm" type="button" onclick="window.print()">${icon('download')} Cetak / PDF</button></div>
    <div style="margin-top:34px">${cardSwitcher(owner.username, 'kartu')}</div></section>`, { desc: 'Kartu nama digital ' + title }));
}

async function vcardFile(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, cardUrl } = c, esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);
  const name = p.full_name || owner.username, parts = name.trim().split(/\s+/), last = parts.length > 1 ? parts.pop() : '';
  const L = ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(last)};${esc(parts.join(' '))};;;`, `FN:${esc(name)}`];
  if (p.profession) L.push('TITLE:' + esc(p.profession)); if (p.whatsapp) L.push('TEL;TYPE=CELL:+' + p.whatsapp); if (p.gmail) L.push('EMAIL;TYPE=INTERNET:' + esc(p.gmail));
  if (p.residence) L.push(`ADR;TYPE=HOME:;;${esc(p.residence)};;;;`); if (p.birth_date) L.push('BDAY:' + p.birth_date);
  L.push('URL:' + cardUrl, 'NOTE:' + esc(p.tags_list.join(', ')), 'END:VCARD');
  return new Response(L.join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'Content-Disposition': `attachment; filename="${owner.username.replace(/[^a-z0-9._-]/gi, '')}.vcf"` } });
}

async function photoFile(ctx, id) {
  const ph = await ctx.db.prepare('SELECT mime,data FROM photos WHERE id=?').bind(id).first();
  if (!ph) return new Response('Not found', { status: 404 });
  return new Response(unb64(ph.data), { headers: { 'Content-Type': ph.mime, 'Cache-Control': 'public, max-age=31536000, immutable' } });
}

/* ---------------- admin ---------------- */
async function adminPage(ctx) {
  const admin = ctx.user; if (!admin) return needLogin(ctx);
  if (admin.role !== 'admin') return html(page(ctx, 'Akses ditolak', '<section class="wrap pad-xl center"><h1 class="h2">Akses ditolak</h1></section>'), 403);
  const db = ctx.db, tab = ['orders', 'members', 'create', 'settings'].includes(ctx.url.searchParams.get('tab')) ? ctx.url.searchParams.get('tab') : 'orders';
  const back = '/admin?tab=' + tab + (ctx.url.searchParams.get('q') ? '&q=' + encodeURIComponent(ctx.url.searchParams.get('q')) : '');

  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const act = await ctx.post('action'), id = +(await ctx.post('id'));
    if (act === 'order_paid' || act === 'order_reject') {
      const o = await db.prepare('SELECT * FROM orders WHERE id=?').bind(id).first();
      if (o) {
        const paid = act === 'order_paid';
        const st = [db.prepare('UPDATE orders SET status=?,updated_at=? WHERE id=?').bind(paid ? 'paid' : 'rejected', now(), id)];
        if (paid) st.push(db.prepare(`UPDATE users SET plan='premium', premium_since=COALESCE(premium_since,?) WHERE id=?`).bind(now(), o.user_id));
        await db.batch(st);
        ctx.flash(paid ? 'success' : 'info', paid ? `Pesanan #${id} lunas. Paket Premium member telah diaktifkan.` : `Pesanan #${id} ditolak.`);
      }
    } else if (act === 'set_plan') {
      const u = await userById(ctx, id);
      if (u) { const plan = (await ctx.post('plan')) === 'premium' ? 'premium' : 'free';
        await db.prepare('UPDATE users SET plan=?, premium_since=? WHERE id=?').bind(plan, plan === 'premium' ? (u.premium_since || now()) : null, id).run();
        ctx.flash('success', `Paket ${u.username} diubah menjadi ${plan.toUpperCase()}.`); }
    } else if (act === 'set_status') {
      const u = await userById(ctx, id);
      if (u && u.id !== admin.id) { const s = (await ctx.post('status')) === 'suspended' ? 'suspended' : 'active';
        const st = [db.prepare('UPDATE users SET status=? WHERE id=?').bind(s, id)]; if (s === 'suspended') st.push(db.prepare('DELETE FROM sessions WHERE user_id=?').bind(id));
        await db.batch(st); ctx.flash('success', `Akun ${u.username} ${s === 'active' ? 'diaktifkan.' : 'dinonaktifkan.'}`); }
    } else if (act === 'reset_pw') {
      const u = await userById(ctx, id);
      if (u) { const pw = randomPassword();
        await db.batch([db.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(await hashPassword(pw), id), db.prepare('DELETE FROM sessions WHERE user_id=? AND id<>?').bind(id, ctx.sid)]);
        ctx.flash('cred', JSON.stringify({ username: u.username, password: pw, title: 'Password baru' })); }
    } else if (act === 'delete_user') {
      const u = await userById(ctx, id);
      if (u && u.role !== 'admin') {
        await db.batch(['photos', 'sessions', 'orders', 'profiles'].map((t) => db.prepare(`DELETE FROM ${t} WHERE user_id=?`).bind(id)).concat([db.prepare('DELETE FROM users WHERE id=?').bind(id)]));
        ctx.flash('success', `Akun ${u.username} dihapus.`); }
    } else if (act === 'create_user') {
      const username = (await ctx.post('username')).toLowerCase(), email = (await ctx.post('email')).toLowerCase(), name = cut(await ctx.post('full_name'), 80);
      const pw = (await ctx.post('password')) || randomPassword(), plan = (await ctx.post('plan')) === 'premium' ? 'premium' : 'free', role = (await ctx.post('role')) === 'admin' ? 'admin' : 'member';
      let err = null;
      if (!validUsername(username)) err = 'Username 3–24 karakter: huruf kecil, angka, titik, garis bawah.';
      else if (!validEmail(email)) err = 'Email tidak valid.';
      else if (pw.length < 8) err = 'Password minimal 8 karakter.';
      else if (await db.prepare('SELECT 1 FROM users WHERE username=? OR email=?').bind(username, email).first()) err = 'Username atau email sudah terdaftar.';
      if (err) { ctx.flash('error', err); return redirect('/admin?tab=create'); }
      const t = now();
      const r = await db.prepare('INSERT INTO users(username,email,password_hash,role,plan,premium_since,created_at) VALUES(?,?,?,?,?,?,?)').bind(username, email, await hashPassword(pw), role, plan, plan === 'premium' ? t : null, t).run();
      const nid = r.meta.last_row_id, st = [db.prepare('INSERT INTO profiles(user_id,full_name,gmail) VALUES(?,?,?)').bind(nid, name, email)];
      if (plan === 'premium' && (await ctx.post('record_order'))) st.push(db.prepare(`INSERT INTO orders(user_id,package,amount,status,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?)`).bind(nid, 'PREMIUM', +ctx.setting('premium_price'), 'paid', 'Dibuat oleh admin', t, t));
      await db.batch(st);
      ctx.flash('cred', JSON.stringify({ username, password: pw, title: 'Akun klien dibuat', id: nid }));
      return redirect('/admin?tab=members');
    } else if (act === 'save_settings') {
      const kv = { premium_price: String(Math.max(0, parseInt((await ctx.post('premium_price')).replace(/\D/g, '') || '0', 10))), price_label: cut(await ctx.post('price_label'), 40), admin_wa: normalizeWa(await ctx.post('admin_wa')), payment_info: cut(await ctx.post('payment_info'), 1000), site_tagline: cut(await ctx.post('site_tagline'), 120) };
      await db.batch(Object.entries(kv).map(([k, v]) => db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)').bind(k, v)));
      ctx.flash('success', 'Pengaturan disimpan.');
    }
    return redirect(back);
  }

  // Kredensial baru (dikirim lewat flash 'cred', hanya tampil sekali)
  let cred = null; ctx.flashes = ctx.flashes.filter(([t, m]) => (t === 'cred' ? ((cred = json(m, null)), false) : true));
  const one = async (sql) => Object.values((await db.prepare(sql).first()) || { v: 0 })[0] || 0;
  const stats = { members: await one(`SELECT COUNT(*) FROM users WHERE role='member'`), premium: await one(`SELECT COUNT(*) FROM users WHERE role='member' AND plan='premium'`), pending: await one(`SELECT COUNT(*) FROM orders WHERE status='pending'`), revenue: await one(`SELECT COALESCE(SUM(amount),0) FROM orders WHERE status='paid'`) };
  const defaultPw = await verifyPassword(ctx.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS, admin.password_hash);
  const hid = (n, v) => `<input type="hidden" name="${n}" value="${e(v)}">`;
  const form = (inner, confirm = '') => `<form method="post" action="${e(back)}"${confirm ? ` data-confirm="${e(confirm)}"` : ''}>${ctx.csrfField()}${inner}</form>`;

  let body = '';
  if (tab === 'orders') {
    const { results } = await db.prepare(`SELECT o.*, u.username, p.full_name FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN profiles p ON p.user_id=o.user_id ORDER BY CASE o.status WHEN 'pending' THEN 0 ELSE 1 END, o.id DESC LIMIT 200`).all();
    const badge = { pending: '<span class="badge badge-warn">Menunggu</span>', paid: '<span class="badge badge-ok">Lunas</span>', rejected: '<span class="badge badge-err">Ditolak</span>' };
    body = `<div class="table-wrap"><table><thead><tr><th>#</th><th>Member</th><th>Paket</th><th>Nominal</th><th>Catatan</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
      ${results.length ? '' : '<tr><td colspan="8" class="empty">Belum ada pesanan.</td></tr>'}
      ${results.map((o) => `<tr><td>${o.id}</td><td><b>${e(o.full_name || o.username)}</b><br><span class="muted small">@${e(o.username)}</span></td><td>${e(o.package)}</td><td>${e(rupiah(o.amount))}</td>
        <td class="small">${e(o.note)}</td><td class="small">${e(tanggalId(o.created_at, true))}</td><td>${badge[o.status] || e(o.status)}</td>
        <td>${o.status === 'pending' ? `<div class="actions">${form(hid('action', 'order_paid') + hid('id', o.id) + '<button class="btn btn-gold btn-xs">Lunas &amp; Aktifkan</button>', `Tandai pesanan #${o.id} lunas dan aktifkan Premium?`)}
          ${form(hid('action', 'order_reject') + hid('id', o.id) + '<button class="btn btn-danger btn-xs">Tolak</button>', 'Tolak pesanan ini?')}</div>` : '<span class="muted small">—</span>'}</td></tr>`).join('')}
      </tbody></table></div>`;
  } else if (tab === 'members') {
    const q = (ctx.url.searchParams.get('q') || '').trim();
    let sql = 'SELECT u.*, p.full_name, p.photo FROM users u LEFT JOIN profiles p ON p.user_id=u.id', args = [];
    if (q) { sql += ' WHERE u.username LIKE ? OR u.email LIKE ? OR p.full_name LIKE ?'; args = [`%${q}%`, `%${q}%`, `%${q}%`]; }
    const { results } = await db.prepare(sql + ' ORDER BY u.id DESC LIMIT 300').bind(...args).all();
    body = `<form class="searchbar" method="get" action="/admin">${hid('tab', 'members')}<input type="search" name="q" value="${e(q)}" placeholder="Cari nama, username, email"><button class="btn btn-outline btn-sm">Cari</button></form>
    <div class="table-wrap"><table><thead><tr><th>Member</th><th>Email</th><th>Paket</th><th>Status</th><th>Daftar</th><th>Aksi</th></tr></thead><tbody>
    ${results.length ? '' : '<tr><td colspan="6" class="empty">Tidak ada member.</td></tr>'}
    ${results.map((m) => { const self = m.id === admin.id; return `<tr>
      <td><div class="user-cell"><span class="avatar" style="${m.photo ? `background-image:url(/photo/${e(m.photo)})` : ''}">${m.photo ? '' : e(initials(m.full_name || m.username))}</span>
        <div><b>${e(m.full_name || '—')}</b>${m.role === 'admin' ? ' <span class="badge" style="padding:2px 7px">Admin</span>' : ''}<br><span class="muted small">@${e(m.username)}</span></div></div></td>
      <td class="small">${e(m.email)}</td><td>${m.plan === 'premium' ? '<span class="badge badge-premium">Premium</span>' : '<span class="badge">Gratis</span>'}</td>
      <td>${m.status === 'active' ? '<span class="badge badge-ok">Aktif</span>' : '<span class="badge badge-err">Nonaktif</span>'}</td><td class="small">${e(tanggalId(m.created_at))}</td>
      <td><div class="actions"><a class="btn btn-ghost btn-xs" href="${e(ctx.cardUrl(m.username))}" target="_blank" title="Lihat">${icon('eye')}</a><a class="btn btn-ghost btn-xs" href="/edit?user=${m.id}" title="Edit profil">${icon('pen')}</a>
        ${form(hid('action', 'set_plan') + hid('id', m.id) + (m.plan === 'premium' ? hid('plan', 'free') + '<button class="btn btn-ghost btn-xs">Cabut Premium</button>' : hid('plan', 'premium') + `<button class="btn btn-outline btn-xs">${icon('crown')} Premium</button>`))}
        ${form(hid('action', 'reset_pw') + hid('id', m.id) + `<button class="btn btn-ghost btn-xs" title="Reset password">${icon('lock')}</button>`, `Buat password baru untuk @${m.username}?`)}
        ${self ? '' : form(hid('action', 'set_status') + hid('id', m.id) + hid('status', m.status === 'active' ? 'suspended' : 'active') + `<button class="btn btn-ghost btn-xs">${m.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}</button>`)}
        ${m.role === 'admin' ? '' : form(hid('action', 'delete_user') + hid('id', m.id) + `<button class="btn btn-danger btn-xs" title="Hapus">${icon('trash')}</button>`, `Hapus akun @${m.username} beserta seluruh datanya? Tindakan ini tidak bisa dibatalkan.`)}
      </div></td></tr>`; }).join('')}</tbody></table></div>`;
  } else if (tab === 'create') {
    body = `<div class="panel" style="max-width:720px"><div class="panel-head"><div><h3>Buat akun klien</h3><p class="muted small" style="margin:0">Untuk klien yang membayar langsung ke Anda. Username & password akan ditampilkan setelah dibuat.</p></div></div>
      ${form(`${hid('action', 'create_user')}<label class="field"><span>Nama lengkap klien</span><input type="text" name="full_name" required maxlength="80"></label>
      <div class="grid-2"><label class="field"><span>Username</span><input type="text" name="username" required pattern="[a-z0-9._]{3,24}" maxlength="24"></label><label class="field"><span>Email</span><input type="email" name="email" required></label></div>
      <div class="grid-2"><label class="field"><span>Password</span><input type="text" name="password" minlength="8" placeholder="Kosongkan = dibuat otomatis"></label><label class="field"><span>Peran</span><select name="role"><option value="member">Member</option><option value="admin">Admin</option></select></label></div>
      <div class="grid-2"><label class="field"><span>Paket</span><select name="plan"><option value="premium">PREMIUM — ${e(rupiah(ctx.setting('premium_price')))}</option><option value="free">Gratis</option></select></label>
      <label class="field"><span>&nbsp;</span><label class="check"><input type="checkbox" name="record_order" value="1" checked> Catat sebagai pesanan lunas</label></label></div>
      <button class="btn btn-gold">Buat akun</button>`)}</div>`;
  } else {
    body = `<div class="panel" style="max-width:720px"><div class="panel-head"><h3>Pengaturan</h3></div>${form(`${hid('action', 'save_settings')}
      <div class="grid-2"><label class="field"><span>Harga Paket Premium (Rp)</span><input type="text" inputmode="numeric" name="premium_price" value="${e(ctx.setting('premium_price'))}"></label>
      <label class="field"><span>Keterangan harga</span><input type="text" name="price_label" value="${e(ctx.setting('price_label'))}" placeholder="sekali bayar"></label></div>
      <label class="field"><span>Nomor WhatsApp admin</span><input type="tel" name="admin_wa" value="${e(ctx.setting('admin_wa'))}" placeholder="62812xxxx"><small class="hint">Dipakai untuk tombol konfirmasi pembayaran member.</small></label>
      <label class="field"><span>Informasi pembayaran</span><textarea name="payment_info" rows="4">${e(ctx.setting('payment_info'))}</textarea></label>
      <label class="field"><span>Tagline situs</span><input type="text" name="site_tagline" value="${e(ctx.setting('site_tagline'))}"></label>
      <button class="btn btn-gold">Simpan pengaturan</button>`)}</div>`;
  }

  const credBox = cred ? (() => { const msg = `Akun CLAYWEBCARD Anda:\nLogin: ${ctx.link('/login')}\nUsername: ${cred.username}\nPassword: ${cred.password}\n\nSilakan ganti password setelah masuk.`;
    return `<div class="panel" style="border-color:var(--gold);margin-bottom:24px"><h3>${e(cred.title)}</h3><p class="muted small">Catat & kirimkan ke klien. Password ini hanya ditampilkan sekali.</p>
      <dl class="kv"><dt>Login</dt><dd>${e(ctx.link('/login'))}</dd><dt>Username</dt><dd><span class="secret">${e(cred.username)}</span></dd><dt>Password</dt><dd><span class="secret">${e(cred.password)}</span></dd></dl>
      <div class="btn-row" style="margin-top:16px"><button class="btn btn-outline btn-sm" type="button" data-copy="${e(msg)}">${icon('copy')} Salin pesan</button>${cred.id ? `<a class="btn btn-ghost btn-sm" href="/edit?user=${+cred.id}">${icon('pen')} Isi profil klien</a>` : ''}</div></div>`; })() : '';
  const T = (k, ic, l, extra = '') => `<a href="/admin?tab=${k}" class="${tab === k ? 'on' : ''}">${icon(ic)} ${l}${extra}</a>`;
  return html(page(ctx, 'Panel Admin', `<section class="page"><div class="wrap">
    <div class="page-title"><div><span class="eyebrow">Admin</span><h1>Panel Admin</h1></div><a class="btn btn-gold btn-sm" href="/admin?tab=create">${icon('plus')} Buat akun klien</a></div>
    ${defaultPw ? '<div class="flash flash-error">Keamanan: Anda masih memakai password admin bawaan. <a href="/account">Ganti sekarang</a>.</div>' : ''}${credBox}
    <div class="stats"><div class="stat"><small>Member</small><b>${stats.members}</b></div><div class="stat"><small>Premium</small><b>${stats.premium}</b></div><div class="stat"><small>Menunggu verifikasi</small><b>${stats.pending}</b></div><div class="stat"><small>Pendapatan</small><b>${e(rupiah(stats.revenue))}</b></div></div>
    <nav class="tabs">${T('orders', 'receipt', 'Pesanan', stats.pending ? ` <span class="count">${stats.pending}</span>` : '')}${T('members', 'users', 'Member')}${T('create', 'plus', 'Buat Akun')}${T('settings', 'gear', 'Pengaturan')}</nav>
    ${body}</div></section>`));
}

/* ---------------- router ---------------- */
async function route(ctx) {
  const path = ctx.url.pathname.replace(/\/+$/, '') || '/';
  const m = path.match(/^\/u\/([^/]+)(?:\/(webcard|kartu|vcf))?$/);
  if (m) { const u = decodeURIComponent(m[1]); return m[2] === 'webcard' ? webcardPage(ctx, u) : m[2] === 'kartu' ? namecardPage(ctx, u) : m[2] === 'vcf' ? vcardFile(ctx, u) : cardPage(ctx, u); }
  const ph = path.match(/^\/photo\/([a-f0-9]{24})$/); if (ph) return photoFile(ctx, ph[1]);
  switch (path) {
    case '/': case '/index.php': return homePage(ctx);
    case '/login': return loginPage(ctx);
    case '/register': return registerPage(ctx);
    case '/logout': return logout(ctx);
    case '/dashboard': return dashboardPage(ctx);
    case '/edit': return editPage(ctx);
    case '/account': return accountPage(ctx);
    case '/admin': return adminPage(ctx);
  }
  return null;
}

function setupError(msg) {
  return new Response(`<!doctype html><meta charset="utf-8"><body style="background:#0B0B0C;color:#EEE8DA;font:16px/1.6 sans-serif;padding:40px;max-width:720px;margin:auto">
<h2 style="color:#C9A24D">CLAYWEBCARD — perlu pengaturan</h2><p>${msg}</p>
<ol><li>Cloudflare Dashboard → <b>Storage &amp; Databases → D1</b> → <b>Create database</b> (nama bebas, mis. <code>claywebcard</code>).</li>
<li>Buka project Pages Anda → <b>Settings → Bindings → Add → D1 database</b>. Variable name: <code>DB</code>, pilih database tadi.</li>
<li>Buka tab <b>Deployments</b> → pada deployment terakhir klik <b>⋯ → Retry deployment</b>.</li></ol></body>`, { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/assets/') || ['/favicon.ico', '/site.webmanifest', '/robots.txt'].includes(url.pathname)) return env.ASSETS.fetch(request);
    if (!env.DB) return setupError('Database D1 belum terhubung (binding <code>DB</code> tidak ditemukan).');
    try {
      await migrate(env.DB, env);
      const ctx = new Ctx(request, env);
      await Promise.all([ctx.loadSettings(), ctx.loadUser()]);
      const res = await route(ctx);
      if (!res) return env.ASSETS.fetch(request);
      return ctx.finalize(res);
    } catch (err) {
      console.error(err);
      return new Response('Terjadi kesalahan server: ' + (err && err.message), { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  },
};
