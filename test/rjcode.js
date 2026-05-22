// eslint-disable-next-line node/no-unpublished-require
const chai = require('chai');
const expect = chai.expect;
const { extractRJCode, formatRJCode, getRJCodeImageFolder } = require('../utils/rjcode');

describe('rjcode utils', function() {
  it('keeps leading zeroes when extracting modern RJ codes from folders', function() {
    expect(extractRJCode('VoiceWork/RJ0409483 義理あね。3')).to.equal('0409483');
    expect(extractRJCode('VoiceWork/RJ01394823 夕日と共に堕ちる君。')).to.equal('01394823');
  });

  it('does not partially match RJ codes longer than the supported width', function() {
    expect(extractRJCode('VoiceWork/RJ0123456789 invalid')).to.equal(null);
  });

  it('formats numeric ids with the same width as their original RJ code', function() {
    expect(formatRJCode(409483, '0409483')).to.equal('0409483');
    expect(formatRJCode(1394823, '01394823')).to.equal('01394823');
  });

  it('keeps existing legacy width when no original RJ code is available', function() {
    expect(formatRJCode(407205)).to.equal('407205');
    expect(formatRJCode(1394823)).to.equal('01394823');
  });

  it('builds the correct DLsite image folder from the RJ code width', function() {
    expect(getRJCodeImageFolder(409483, '0409483')).to.equal('0410000');
    expect(getRJCodeImageFolder(1394823, '01394823')).to.equal('01395000');
  });
});
