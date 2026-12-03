"""Create UTF-8 datasets, retaining original electoral-list symbols per election."""
import csv, io, json, pathlib, re, collections, hashlib
ROOT = pathlib.Path(__file__).parent
OUT = ROOT / 'prepared'
OUT.mkdir(exist_ok=True)
DATES = {19:'2013-01-22',20:'2015-03-17',21:'2019-04-09',22:'2019-09-17',23:'2020-03-02',24:'2021-03-23',25:'2022-11-01'}
stat_fields=['knesset','election_date','locality_code','locality_name','record_type','eligible_voters','voters','invalid_votes','valid_votes','turnout_pct']
vote_fields=['knesset','election_date','locality_code','locality_name','record_type','list_symbol','votes','share_of_valid_pct']
summary=[]
all_stats=[]
all_votes=[]
for k,date in DATES.items():
    files=list(ROOT.glob(f'knesset_{k}_*.csv'))
    assert len(files)==1,(k,files)
    p=files[0]; b=p.read_bytes()
    for encoding in ('utf-8-sig','cp1255'):
        try: text=b.decode(encoding); break
        except UnicodeDecodeError: pass
    reader=csv.reader(io.StringIO(text)); headers=next(reader)
    headers=[h.strip() for h in headers]
    kept=[(i,h) for i,h in enumerate(headers) if h]
    clean_rows=[]; checks=[]; specials=[]; seen=set(); totals=collections.Counter()
    for source_row,row in enumerate(reader,2):
        if not any(x.strip() for x in row):continue
        assert len(row)==len(headers),(k,source_row,len(row),len(headers))
        d={h:row[i].strip() for i,h in kept}
        clean_rows.append(d)
        code=d['סמל ישוב']; name=d['שם ישוב']
        assert code not in seen,(k,'duplicate locality code',code)
        seen.add(code)
        eligible=int(d['בזב']);voters=int(d['מצביעים']);invalid=int(d['פסולים']);valid=int(d['כשרים'])
        nongeo=(code in {'0','9999','99999'} or 'מעטפ' in name or not name)
        rtype='non_geographic' if nongeo else 'locality'
        if nongeo:specials.append({'code':code,'name':name,'valid_votes':valid})
        party=[h for h in headers if h and h not in {'סמל ועדה','שם ישוב','סמל ישוב','בזב','מצביעים','פסולים','כשרים'}]
        assert valid+invalid==voters,(k,code,'valid + invalid != voters')
        assert sum(int(d[h]) for h in party)==valid,(k,code,'party sum != valid')
        totals.update({'eligible_voters':eligible,'voters':voters,'invalid_votes':invalid,'valid_votes':valid})
        turnout=f'{100*voters/eligible:.6f}' if eligible and not nongeo else ''
        all_stats.append(dict(zip(stat_fields,[k,date,code,name,rtype,eligible,voters,invalid,valid,turnout])))
        for symbol in party:
            v=int(d[symbol]);pct=f'{100*v/valid:.6f}' if valid else ''
            all_votes.append(dict(zip(vote_fields,[k,date,code,name,rtype,symbol,v,pct])))
    with (OUT/f'knesset_{k}_{date}_utf8.csv').open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=[h for _,h in kept]);w.writeheader();w.writerows(clean_rows)
    summary.append({'knesset':k,'election_date':date,'source_file':p.name,'source_encoding':encoding,'source_sha256':hashlib.sha256(b).hexdigest(),'rows':len(clean_rows),'list_columns':len(party),'non_geographic_rows':specials,'sums':dict(totals),'row_arithmetic_checks':'passed'})
for filename,fields,rows in [('locality_election_totals.csv',stat_fields,all_stats),('locality_list_votes_long.csv',vote_fields,all_votes)]:
    with (OUT/filename).open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(rows)
with (ROOT/'validation_report.json').open('w',encoding='utf-8') as f:json.dump(summary,f,ensure_ascii=False,indent=2)
print(json.dumps({'elections':len(summary),'locality_election_rows':len(all_stats),'list_vote_rows':len(all_votes),'election_summary':summary},ensure_ascii=False,indent=2))
