// 「作る」画面の入口。契約は docs/CONTRACT-2.md の make/index.js。
// どの画面も ctx.act を自分で呼ぶ（creation.save / fish.land / craft / shop.buy / item.sell / creation.sell / decor.*）。呼ぶ側は重ねて送らない。
import {styled, creationCanvas} from './common.js';
import {openPixelStudio} from './studio.js';
import {openFishing} from './fishing.js';
import {openWorkshop, openShop} from './trade.js';
import {openDecor} from './decor.js';
await styled;   // 書式が届いてから使えるようにする。届かなくても先へ進む
export {openPixelStudio, openFishing, openWorkshop, openShop, openDecor, creationCanvas};
