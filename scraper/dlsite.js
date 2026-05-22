const cheerio = require('cheerio');
const axios = require('./axios');
const { nameToUUID, hasLetter } = require('./utils');
const scrapeWorkMetadataFromHVDB = require('./hvdb');
const { formatRJCode } = require('../utils/rjcode');

const getLabels = (language) => {
  switch(language) {
    case 'ja-jp':
      return {
        cookieLocale: 'locale=ja-jp',
        ageRatings: ['年齢指定'],
        genre: ['ジャンル'],
        va: ['声優'],
        release: ['販売日', '発売日'],
        series: ['シリーズ名']
      };
    case 'zh-tw':
      return {
        cookieLocale: 'locale=zh-tw',
        ageRatings: ['年齡指定'],
        genre: ['分類'],
        va: ['聲優'],
        release: ['販賣日', '販售日', '發售日'],
        series: ['系列名']
      };
    default:
      return {
        cookieLocale: 'locale=zh-cn',
        ageRatings: ['年龄指定'],
        genre: ['分类'],
        va: ['声优'],
        release: ['贩卖日', '发售日', '贩售日'],
        series: ['系列名']
      };
  }
};

const normalizeHeading = value => String(value || '').replace(/\s/g, '');

const findOutlineRow = ($, workOutline, labels) => {
  const normalizedLabels = labels.map(normalizeHeading);
  let matchedRow = null;

  workOutline.find('tr').each(function() {
    const row = $(this);
    const heading = normalizeHeading(row.children('th').first().text());
    if (normalizedLabels.includes(heading)) {
      matchedRow = row;
      return false;
    }
    return undefined;
  });

  return matchedRow;
};

const parseReleaseDate = (value) => {
  const release = String(value || '').replace(/[^0-9]/ig, '');
  return (release.length >= 8)
    ? `${release.slice(0, 4)}-${release.slice(4, 6)}-${release.slice(6, 8)}`
    : '';
};

const parseAgeRating = (value) => {
  const ageRating = String(value || '').replace(/\s/g, '').toUpperCase();
  return ageRating.includes('R18')
    || ageRating.includes('R-18')
    || ageRating.includes('18禁')
    || ageRating.includes('18+');
};

const parseStaticWorkMetadataFromDLsiteHTML = (data, id, language, url = '') => {
  const labels = getLabels(language);
  const $ = cheerio.load(data);
  const work = { id, tags: [], vas: [] };

  work.title = $('meta[property="og:title"]').attr('content');
  if (work.title === undefined && url) {
    work.title = $(`a[href="${url}"] span`).text();
  }

  const titlePattern = / \[.+\] \| DLsite$/;
  work.title = (work.title || '').replace(titlePattern, '');

  const circleElement = $('span[class="maker_name"]').children('a');
  const circleUrl = circleElement.attr('href');
  const circleName = circleElement.text();
  work.circle = (circleUrl && circleName)
    ? { id: parseInt(circleUrl.substr(-10, 5)), name: circleName }
    : {};

  const workOutline = $('#work_outline');

  const ageRatingRow = findOutlineRow($, workOutline, labels.ageRatings);
  const ageRating = ageRatingRow ? ageRatingRow.children('td').text() : '';
  work.nsfw = parseAgeRating(ageRating);

  const releaseRow = findOutlineRow($, workOutline, labels.release);
  work.release = releaseRow ? parseReleaseDate(releaseRow.children('td').text()) : '';

  const seriesRow = findOutlineRow($, workOutline, labels.series);
  const seriesElement = seriesRow ? seriesRow.children('td').children('a') : $();
  if (seriesElement.length) {
    const seriesUrl = seriesElement.attr('href');
    if (seriesUrl.match(/SRI(\d{10})/)) {
      work.series = {
        id: parseInt(seriesUrl.match(/SRI(\d{10})/)[1]),
        name: seriesElement.text()
      };
    }
  }

  const genreRow = findOutlineRow($, workOutline, labels.genre);
  if (genreRow) {
    genreRow.children('td').children('div').children('a').each(function() {
      const tagUrl = $(this).attr('href');
      const tagName = $(this).text();
      if (tagUrl.match(/genre\/(\d{3})/)) {
        work.tags.push({
          id: parseInt(tagUrl.match(/genre\/(\d{3})/)[1]),
          name: tagName
        });
      }
    });
  }

  const vaRow = findOutlineRow($, workOutline, labels.va);
  if (vaRow) {
    vaRow.children('td').children('a').each(function() {
      const vaName = $(this).text().trim();
      work.vas.push({
        id: nameToUUID(vaName),
        name: vaName
      });
    });
  }

  if (work.tags.length === 0 && work.vas.length === 0) {
    throw new Error('Couldn\'t parse data from DLsite work page.');
  }

  return work;
};

/**
 * Scrapes static work metadata from public DLsite page HTML.
 * @param {number} id Work id.
 * @param {String} language 'ja-jp', 'zh-tw' or 'zh-cn'
 * @param {String} originalRJCode Numeric RJ code as found on disk, preserving leading zeroes.
 */
const scrapeStaticWorkMetadataFromDLsite = (id, language, originalRJCode = null) => new Promise((resolve, reject) => {
  const rjcode = formatRJCode(id, originalRJCode);
  const url = `https://www.dlsite.com/maniax/work/=/product_id/RJ${rjcode}.html`;
  let work;

  axios.retryGet(url, {
    retry: {},
    headers: { "cookie": getLabels(language).cookieLocale }
  })
    .then(response => response.data)
    .then((data) => {
      work = parseStaticWorkMetadataFromDLsiteHTML(data, id, language, url);
    })
    .then(() => {
      if (work.vas.length === 0) {
        // 从 DLsite 抓不到声优信息时, 从 HVDB 抓取声优信息
        scrapeWorkMetadataFromHVDB(id)
          .then((metadata) => {
            if (metadata.vas.length <= 1) {
              // N/A
              work.vas = metadata.vas;
            } else {
              // 过滤掉英文的声优名
              metadata.vas.forEach(function(va) {
                if (!hasLetter(va.name)) {
                  work.vas.push(va);
                }
              });
            }

            resolve(work);
          })
          .catch((error) => {
            reject(new Error(error.message));
          });
      } else {
        resolve(work);
      }
    })
    .catch((error) => {
      if (error.response) {
        reject(new Error(`Couldn't request work page HTML (${url}), received: ${error.response.status}.`));
      } else {
        reject(error);
      }
    });
});

/**
 * Requests dynamic work metadata from public DLsite API.
 * @param {number} id Work id.
 * @param {String} originalRJCode Numeric RJ code as found on disk, preserving leading zeroes.
 */
const scrapeDynamicWorkMetadataFromDLsite = (id, originalRJCode = null) => new Promise((resolve, reject) => {
  const rjcode = formatRJCode(id, originalRJCode);
  const url = `https://www.dlsite.com/maniax-touch/product/info/ajax?product_id=RJ${rjcode}`;

  axios.retryGet(url, { retry: {} })
    .then(response => response.data[`RJ${rjcode}`])
    .then((data) => {
      const work = {};
      work.dl_count = data.dl_count ? data.dl_count : "0";
      work.rate_average_2dp = data.rate_average_2dp ? data.rate_average_2dp : 0.0;
      work.rate_count = data.rate_count ? data.rate_count : 0;
      work.rate_count_detail = data.rate_count_detail;
      work.review_count = data.review_count;
      work.price = data.price;
      if (data.rank.length) {
        work.rank = data.rank;
      }
      console.log(`[RJ${rjcode}] 成功从 DLSite 抓取Dynamic元数据...`);
      resolve(work);
    })
    .catch((error) => {
      if (error.response) {
        reject(new Error(`Couldn't request work page HTML (${url}), received: ${error.response.status}.`));
      } else {
        reject(error);
      }
    });
});

/**
 * Scrapes work metadata from public DLsite page HTML.
 * @param {number} id Work id.
 * @param {String} language 'ja-jp', 'zh-tw' or 'zh-cn'
 * @param {String} originalRJCode Numeric RJ code as found on disk, preserving leading zeroes.
 */
const scrapeWorkMetadataFromDLsite = (id, language, originalRJCode = null) => {
  return Promise.all([
    scrapeStaticWorkMetadataFromDLsite(id, language, originalRJCode),
    scrapeDynamicWorkMetadataFromDLsite(id, originalRJCode)
  ])
    .then((res) => {
      const work = {};
      return Object.assign(work, res[0], res[1]);
    });
};

module.exports = {
  scrapeWorkMetadataFromDLsite,
  scrapeDynamicWorkMetadataFromDLsite,
  parseStaticWorkMetadataFromDLsiteHTML
};
