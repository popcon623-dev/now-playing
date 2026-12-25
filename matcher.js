/* Now Playing — 보유 컬렉션 79장 우선 매칭 엔진
 * AudD / Apple Music / Spotify 인식 결과를 정규화해 USER_COLLECTION 79건과 대조한다.
 * 브라우저(window.NowPlayingMatcher)와 Node(module.exports) 양쪽에서 쓸 수 있다. */
(function (global) {
  'use strict';

  var ROLE_RE = /^(?:violin|viola|cello|piano|conductor|mezzo[- ]soprano|soprano|tenor|bass|flute|oboe|clarinet|horn|harpsichord|organ|guitar|drums|percussion|feat\.?.*|ft\.?.*|with .*|.*orchestra\s*20?|.*ensemble)$/i;

  function stripDiacritics(s) {
    if (s && s.normalize) {
      try { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* ignore */ }
    }
    return s || '';
  }

  /* 표기 정규화: 소문자·발음기호 제거·feat/remaster/deluxe 등 꼬리표 제거·구두점→공백 */
  function normalize(s) {
    s = String(s == null ? '' : s);
    s = stripDiacritics(s).toLowerCase();
    s = s.replace(/[\u2018\u2019\u02bc\u0060\u00b4]/g, "'");
    s = s.replace(/[\(\[\{]\s*(?:feat\.?|ft\.?|featuring)\s[^\)\]\}]*[\)\]\}]/gi, ' ');
    s = s.replace(/\s+(?:feat\.?|ft\.?|featuring)\s.*$/i, ' ');
    s = s.replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g, function (m) {
      if (/(remaster|deluxe|edition|ver\.?\b|version|explicit|clean|mono|stereo|bonus|anniversary|expanded|special|collector|reissue|sacd|hybrid|shm|uhq|blu-spec|24\s?bit|192k|96k|mastered|title|inst\.?\b|lp|cd)/i.test(m)) return ' ';
      return ' ' + m.slice(1, -1) + ' ';
    });
    s = s.replace(/\b(?:remaster(?:ed)?|deluxe|bonus track|extended|single version|album version|radio edit)\b/gi, ' ');
    try {
      s = s.replace(/[^\p{L}\p{N}]+/gu, ' ');
    } catch (e) {
      s = s.replace(/[^0-9a-z\u00c0-\uffff]+/g, ' ');
    }
    return s.replace(/\s+/g, ' ').trim();
  }

  function compact(s) { return normalize(s).replace(/ /g, ''); }

  function bigramDice(a, b) {
    if (!a || !b) return 0;
    if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
    var map = {}, i, g, n = 0;
    for (i = 0; i < a.length - 1; i++) { g = a.substr(i, 2); map[g] = (map[g] || 0) + 1; n++; }
    var hit = 0;
    for (i = 0; i < b.length - 1; i++) { g = b.substr(i, 2); if (map[g] > 0) { map[g]--; hit++; } }
    return (2 * hit) / (n + (b.length - 1));
  }

  function tokenDice(a, b) {
    var ta = a.split(' ').filter(function (t) { return t.length >= 2; });
    var tb = b.split(' ').filter(function (t) { return t.length >= 2; });
    if (!ta.length || !tb.length) return 0;
    var used = {}, hit = 0;
    for (var i = 0; i < ta.length; i++) {
      for (var j = 0; j < tb.length; j++) {
        if (used[j]) continue;
        if (ta[i] === tb[j] || (ta[i].length >= 3 && tb[j].length >= 3 && (ta[i].indexOf(tb[j]) >= 0 || tb[j].indexOf(ta[i]) >= 0))) {
          used[j] = true; hit++; break;
        }
      }
    }
    return (2 * hit) / (ta.length + tb.length);
  }

  /* 정규화된 두 문자열의 유사도 (0~1) */
  function similarity(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    var ca = a.replace(/ /g, ''), cb = b.replace(/ /g, '');
    if (ca === cb) return 1;
    var short = ca.length <= cb.length ? ca : cb, long = ca.length <= cb.length ? cb : ca;
    if (short.length >= 3 && long.indexOf(short) >= 0) {
      return Math.min(0.93, 0.80 + 0.13 * (short.length / long.length));
    }
    var d = bigramDice(ca, cb);
    var t = tokenDice(a, b);
    return Math.min(0.85, Math.max(d, t));
  }

  function compactSim(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    var short = a.length <= b.length ? a : b, long = a.length <= b.length ? b : a;
    if (short.length >= 3 && long.indexOf(short) >= 0) return 0.9;
    return Math.min(0.8, bigramDice(a, b));
  }

  /* 아티스트 문자열 → 별칭 목록 (괄호 안팎, · / & , 분리, 역할 괄호 제거) */
  function buildAliases(artist) {
    var out = [], seen = {};
    function add(s) {
      var c = compact(s);
      if (c.length >= 2 && !seen[c]) { seen[c] = 1; out.push(c); }
    }
    function handle(part) {
      part = String(part || '').trim();
      if (!part) return;
      // 괄호 안팎 분리
      var m = part.match(/^(.*?)\(([^()]*)\)\s*$/);
      if (m) {
        add(m[1]);
        var inner = m[2].trim();
        if (inner && !ROLE_RE.test(inner)) {
          inner.split(/\s*[,&]\s*|\s+and\s+/i).forEach(function (x) { add(x); });
        }
        part = m[1];
      } else {
        add(part);
      }
    }
    String(artist || '').split(/\s*[·\/&,]\s*|\s+feat\.?\s+|\s+ft\.?\s+|\s+with\s+/i).forEach(handle);
    return out;
  }

  /* 음반 제목 → 비교용 변형들 (전체, 앞 수식어 제거, 구분자 분리, 콜론 뒤) */
  function albumVariants(title) {
    var out = [], seen = {};
    function add(v) {
      var n = normalize(v);
      if (!n) return;
      if (n.replace(/ /g, '').length < 2) return;
      if (!seen[n]) { seen[n] = 1; out.push(n); }
    }
    var t = String(title || '');
    add(t);
    var core = t.replace(/^\s*(?:정규\s*\d+\s*집|미니\s*\d+\s*집|\d+\s*집|EP|싱글|single|정규)\s*[:.\-–—]?\s*/i, '');
    core = core.replace(/\s*[\(\[][^\)\]]*(?:SACD|LP|CD|Deluxe|Edition|Pressing|Ver\.?|Remaster\w*)[^\)\]]*[\)\]]\s*$/i, '');
    core = core.replace(/\s*[—–-]\s*(?:Deluxe Edition|Special Vinyl Edition|2nd Pressing|\d+(?:st|nd|rd|th) Pressing|Remaster\w*(?: Edition)?)\s*$/i, '');
    add(core);
    var pieces = t.split(/\s*[·\/]\s*|\s+[—–]\s+/);
    pieces.forEach(function (p) {
      add(p);
      var p2 = p.replace(/^[^:：]{1,40}[:：]\s*/, '');
      if (p2 !== p) add(p2);
    });
    var afterColon = t.replace(/^[^:：]{1,40}[:：]\s*/, '');
    if (afterColon !== t) add(afterColon);
    return out;
  }

  function prepare(rec) {
    var aliases = buildAliases(rec.artist);
    var trackNorm = (rec.tracks || []).map(function (t) { return normalize(t); }).filter(Boolean);
    var albumNorm = albumVariants(rec.title);
    // 컬렉션 제목 자체도 트랙 매칭의 보조 변형으로 쓴다(트랙리스트 없는 음반)
    return {
      rec: rec,
      aliases: aliases,
      albums: albumNorm,
      tracks: trackNorm,
      artistCountKey: aliases.join('|')
    };
  }

  function prepareCollection(collection) {
    var prepared = (collection || []).map(prepare);
    // 같은 별칭을 공유하는 음반 수 계산 (동명 아티스트 다수 판별)
    var counts = {};
    prepared.forEach(function (p) {
      p.aliases.forEach(function (a) { counts[a] = (counts[a] || 0) + 1; });
    });
    prepared.forEach(function (p) {
      var min = 99;
      p.aliases.forEach(function (a) { if (counts[a] && counts[a] < min) min = counts[a]; });
      p.siblings = (min === 99 ? 1 : min);
    });
    return prepared;
  }

  function queryAliases(list) {
    var out = [], seen = {};
    (list || []).forEach(function (s) {
      buildAliases(s).forEach(function (c) { if (!seen[c]) { seen[c] = 1; out.push(c); } });
    });
    return out;
  }

  /* 인식 결과(AudD 응답 result 또는 {artist, album, title}) → 비교 쿼리 */
  function buildQuery(result) {
    result = result || {};
    var artists = [], albums = [], titles = [];
    function push(arr, v) { if (typeof v === 'string' && v.trim()) arr.push(v); }
    push(artists, result.artist);
    push(albums, result.album);
    push(titles, result.title);
    var am = result.apple_music || result.appleMusic;
    if (am) {
      push(artists, am.artistName);
      push(albums, am.collectionName);
      push(titles, am.trackName);
    }
    var sp = result.spotify;
    if (sp) {
      push(titles, sp.name);
      if (Array.isArray(sp.artists)) sp.artists.forEach(function (a) { if (a) push(artists, a.name); });
      if (sp.album) {
        push(albums, sp.album.name);
        if (Array.isArray(sp.album.artists)) sp.album.artists.forEach(function (a) { if (a) push(artists, a.name); });
      }
    }
    var q = {
      artistsRaw: artists, albumsRaw: albums, titlesRaw: titles,
      artistAliases: queryAliases(artists),
      albums: albums.map(normalize).filter(Boolean),
      titles: titles.map(normalize).filter(Boolean)
    };
    return q;
  }

  function scoreOne(p, q) {
    var i, j, v;
    var a = 0;
    for (i = 0; i < p.aliases.length; i++) {
      for (j = 0; j < q.artistAliases.length; j++) {
        v = compactSim(p.aliases[i], q.artistAliases[j]);
        if (v > a) a = v;
      }
    }
    var l = 0;
    for (i = 0; i < p.albums.length; i++) {
      for (j = 0; j < q.albums.length; j++) {
        v = similarity(p.albums[i], q.albums[j]);
        if (v > l) l = v;
      }
    }
    var t = 0;
    for (i = 0; i < p.tracks.length; i++) {
      for (j = 0; j < q.titles.length; j++) {
        v = similarity(p.tracks[i], q.titles[j]);
        if (v > t) t = v;
      }
    }
    return { artist: a, album: l, track: t };
  }

  function accepted(s) {
    var a = s.artist, l = s.album, t = s.track;
    if (a >= 0.85 && l >= 0.78) return true;
    if (a >= 0.55 && l >= 0.80) return true;
    if (a >= 0.90 && l >= 0.55) return true;
    if (t >= 0.90 && a >= 0.55) return true;
    if (t >= 0.85 && l >= 0.60) return true;
    if (t >= 0.95 && a >= 0.35) return true;
    if (l >= 0.93) return true;
    return false;
  }

  function createMatcher(collection) {
    var prepared = prepareCollection(collection);
    return {
      prepared: prepared,
      match: function (result) {
        var q = buildQuery(result);
        var best = null, runner = null;
        for (var k = 0; k < prepared.length; k++) {
          var p = prepared[k];
          var s = scoreOne(p, q);
          var total = 35 * s.artist + 40 * s.album + 25 * s.track;
          var ok = accepted(s);
          var cand = {
            matched: ok, record: p.rec, score: Math.round(total),
            artist: Math.round(s.artist * 100) / 100,
            album: Math.round(s.album * 100) / 100,
            track: Math.round(s.track * 100) / 100,
            siblings: p.siblings
          };
          if (ok) {
            if (!best || cand.score > best.score || (cand.score === best.score && cand.track > best.track)) {
              if (best) runner = best;
              best = cand;
            } else if (!runner || cand.score > runner.score) {
              runner = cand;
            }
          }
        }
        if (!best) return { matched: false, query: q, best: null, runner: runner };
        // 최고 점수와 근접(±3)하면서 트랙이 더 잘 맞는 후보가 있으면 그쪽(예: 편집반보다 정규반)
        if (runner && runner.score >= best.score - 3 && runner.track > best.track + 0.1) {
          var tmp = best; best = runner; runner = tmp;
        }
        best.query = q;
        best.runner = runner;
        return best;
      }
    };
  }

  /* 한 번에 대조하는 편의 함수: matchCollection(collection, result) */
  function matchCollection(collection, result) {
    return createMatcher(collection).match(result);
  }

  var api = {
    normalize: normalize,
    compact: compact,
    similarity: similarity,
    buildAliases: buildAliases,
    albumVariants: albumVariants,
    buildQuery: buildQuery,
    prepareCollection: prepareCollection,
    createMatcher: createMatcher,
    matchCollection: matchCollection
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NowPlayingMatcher = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
