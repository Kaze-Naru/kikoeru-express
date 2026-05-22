// eslint-disable-next-line node/no-unpublished-require
const chai = require('chai');
const expect = chai.expect;
const { parseStaticWorkMetadataFromDLsiteHTML } = require('../scraper/dlsite');

describe('DLsite static metadata parser', function() {
  it('parses release date when the outline header has whitespace', function() {
    const html = `
      <html>
        <head>
          <meta property="og:title" content="Test Work [Test Circle] | DLsite">
        </head>
        <body>
          <span class="maker_name"><a href="/maniax/circle/profile/=/maker_id/RG12345.html">Test Circle</a></span>
          <table id="work_outline">
            <tbody>
              <tr>
                <th>
                  贩卖日
                </th>
                <td>2025年06月16日</td>
              </tr>
              <tr>
                <th>年龄指定</th>
                <td><span>全年龄</span></td>
              </tr>
              <tr>
                <th>分类</th>
                <td><div><a href="/maniax/fsr/=/genre/036">ASMR</a></div></td>
              </tr>
              <tr>
                <th>声优</th>
                <td><a>柚木つばめ</a></td>
              </tr>
            </tbody>
          </table>
        </body>
      </html>
    `;

    const work = parseStaticWorkMetadataFromDLsiteHTML(html, 409483, 'zh-cn');
    expect(work.release).to.equal('2025-06-16');
    expect(work.nsfw).to.equal(false);
  });

  it('parses R18 age rating from zh-cn DLsite outline', function() {
    const ageLabel = '\u5e74\u9f84\u6307\u5b9a';
    const genreLabel = '\u5206\u7c7b';
    const vaLabel = '\u58f0\u4f18';
    const html = `
      <html>
        <head>
          <meta property="og:title" content="Test Work [Test Circle] | DLsite">
        </head>
        <body>
          <span class="maker_name"><a href="/maniax/circle/profile/=/maker_id/RG12345.html">Test Circle</a></span>
          <table id="work_outline">
            <tbody>
              <tr>
                <th>${ageLabel}</th>
                <td><span>R18</span></td>
              </tr>
              <tr>
                <th>${genreLabel}</th>
                <td><div><a href="/maniax/fsr/=/genre/036">ASMR</a></div></td>
              </tr>
              <tr>
                <th>${vaLabel}</th>
                <td><a>Test VA</a></td>
              </tr>
            </tbody>
          </table>
        </body>
      </html>
    `;

    const work = parseStaticWorkMetadataFromDLsiteHTML(html, 1618632, 'zh-cn');
    expect(work.nsfw).to.equal(true);
  });
});
