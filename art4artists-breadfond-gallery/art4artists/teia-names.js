// Enriches tokens with data from the Teia indexer, used by the patched bundle:
// - artist_profile.teia_name: Teia username of the artist (teia_users)
// - t4f_shares: beneficiary shares when the artist is a collab/split contract
// Called by static/js/main.*.js after the token query returns.
var HOLDER_TYPES = {
  benefactor: 'beneficiary',
  core_participant: 'collaborator',
}

window.t4fAddTeiaNames = function (data) {
  var tokens = (data && data.tokens) || []
  var addresses = tokens
    .map(function (t) {
      return t.artist_address
    })
    .filter(function (a, i, all) {
      return a && all.indexOf(a) === i
    })
  if (!addresses.length) return data

  return fetch('https://teztok.teia.rocks/v1/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query:
        'query T4F($a: [String!]!) {' +
        ' teia_users(where: { user_address: { _in: $a } }) { user_address name }' +
        ' teia_split_contracts(where: { contract_address: { _in: $a } }) {' +
        '   contract_address total_shares' +
        '   shareholders { shareholder_address shares holder_type shareholder_profile { name } }' +
        ' } }',
      variables: { a: addresses },
    }),
  })
    .then(function (res) {
      return res.json()
    })
    .then(function (json) {
      var d = json.data || {}
      var names = {}
      ;(d.teia_users || []).forEach(function (u) {
        if (u.name) names[u.user_address] = u.name
      })
      var shares = {}
      ;(d.teia_split_contracts || []).forEach(function (c) {
        shares[c.contract_address] = c.shareholders
          .slice()
          .sort(function (a, b) {
            return b.shares - a.shares
          })
          .map(function (s) {
            var who =
              (s.shareholder_profile && s.shareholder_profile.name) ||
              s.shareholder_address.slice(0, 5) +
                '…' +
                s.shareholder_address.slice(-5)
            var pct = +((s.shares / c.total_shares) * 100).toFixed(2)
            var type = HOLDER_TYPES[s.holder_type]
            return {
              address: s.shareholder_address,
              label: who + ' — ' + pct + '%' + (type ? ' (' + type + ')' : ''),
            }
          })
      })
      tokens.forEach(function (t) {
        var name = names[t.artist_address]
        if (name)
          t.artist_profile = Object.assign({}, t.artist_profile, {
            teia_name: name,
          })
        if (shares[t.artist_address]) t.t4f_shares = shares[t.artist_address]
      })
      return data
    })
    .catch(function () {
      // Enrichment is cosmetic: on failure show the plain cards.
      return data
    })
}
