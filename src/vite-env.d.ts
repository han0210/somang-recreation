/// <reference types="vite/client" />

/**
 * 프론트엔드 환경 변수. 둘 다 공개되어도 되는 값이다 (Supabase 프로젝트 주소, anon/publishable 키).
 * 서비스 롤 키·DB 비밀번호는 절대 VITE_ 변수로 만들지 않는다 (번들에 그대로 들어감).
 */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
