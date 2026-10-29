/**
 * DOM(React)용 픽셀 아바타. Phaser와 같은 그리기 함수를 써서 프로젝터·진행자 화면의 모습이 일치한다.
 * faceImage(사진 기반 얼굴)가 있으면 몸 위에 얼굴 PNG를 겹쳐 표시한다.
 */
import { useMemo } from 'react';
import { AVATAR_H, AVATAR_W, drawAvatar, drawBody, FACE_SIZE } from '../art/avatar';
import type { AvatarSpec } from '../game/types';

const cache = new Map<string, string>();

function avatarUrl(spec: AvatarSpec, bodyOnly: boolean): string {
  const key = JSON.stringify({ ...spec, faceImage: undefined, bodyOnly });
  let url = cache.get(key);
  if (!url) {
    url = (bodyOnly ? drawBody(spec) : drawAvatar(spec)).toDataURL(1);
    cache.set(key, url);
  }
  return url;
}

interface Props {
  spec: AvatarSpec;
  /** 표시 크기(CSS 길이). 기본 픽셀 크기 24x32를 비율 유지로 확대 */
  width: string;
  className?: string;
}

export function PixelAvatar({ spec, width, className }: Props) {
  const url = useMemo(() => avatarUrl(spec, !!spec.faceImage), [spec]);
  return (
    <span className={`pixel-avatar ${className ?? ''}`} style={{ width, aspectRatio: `${AVATAR_W} / ${AVATAR_H}` }}>
      <img src={url} alt="" />
      {spec.faceImage && (
        <img src={spec.faceImage} alt="" style={{ width: `${(FACE_SIZE / AVATAR_W) * 100}%`, height: 'auto' }} />
      )}
    </span>
  );
}
