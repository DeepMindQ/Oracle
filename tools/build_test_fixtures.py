#!/usr/bin/env python3
"""Create synthetic test datasets in an explicitly separate temporary copy. Never run against production."""
import pathlib, sys, json, datetime, subprocess, os
root=pathlib.Path(sys.argv[1]).resolve()
assert (root/'.egi-test-only').is_file(), 'Test-only workspace marker required'
assert not json.loads((root/'data/companies.json').read_text()), 'EGI01 fixtures require an empty initial workspace'
day=datetime.date.today().isoformat(); url='https://example.test/evidence'
ids=[f'synthetic-account-{i:02d}' for i in range(1,23)]+[f'fixture-account-{i:04d}' for i in range(1,857)]
cs=[]
for i,cid in enumerate(ids):
 ind='it' if cid in {'synthetic-account-07','synthetic-account-17','synthetic-account-12'} else 'gov' if i==30 else 'industrial'
 name='Synthetic Account Partner Business Solutions' if cid=='synthetic-account-07' else f'Synthetic Account {i+1:02d}' if i<22 else f'Synthetic Enterprise {i+1:04d}'
 cs.append(dict(id=cid,n=name,ind=ind,sub='Synthetic operations and logistics',seg='STAFFING' if ind=='it' else 'ICP',city='Dubai',size='5000+' if cid=='synthetic-account-15' else '100-500',hq='UAE',conf='low',tech=1,web='synthetic-partner.example.test' if cid=='synthetic-account-07' else cid+'.example.test',note=None,swept=day,src='synthetic fixture'))
field=lambda v:dict(value=v,source=url,date=day,kind='Synthetic test fixture',dateType='accessed')
for c in cs:
 if c['ind']=='gov':continue
 partner=c['ind']=='it'; c['oracle']=dict(market='UAE',segment='oracleIT' if partner else 'nonIT',headcountMin=101,headcountMax=500 if not partner else 250,revenueMinUSD=20000000,revenueMaxUSD=50000000,relevance='netsuite-partner' if partner else 'netsuite-existing',services=['S22'] if partner else ['S02'],offshore='unknown',evidence={k:field('Synthetic '+k) for k in ('market','core','headcount','technology','revenue')})
prof={cid:{'fields':{'overview':field('Synthetic organisation'),'business':field('Synthetic inventory and workflow'),'technology':field('Dynamics 365 ERP integration')},'brief':'Synthetic test company'} for cid in ids[:23]}
ex={cid:[dict(name=('Synthetic Executive One' if cid=='synthetic-account-08' else 'Synthetic Executive Two') if j==0 else f'Synthetic Role {j}',title=['CFO','CIO','COO','Group Finance Director'][j],src=url,reviewed=day,sourceType='Synthetic') for j in range(4)] for cid in ['synthetic-account-02','synthetic-account-08']}
signals=[dict(cid='synthetic-account-02',d=day,type='expansion',h='Synthetic ERP expansion',s='Synthetic',u=url,src='public-research')]
events=[]
for cid in ['synthetic-account-02','synthetic-account-15','synthetic-account-16','synthetic-account-22']:
 events.append(dict(cid=cid,title='Synthetic technology project',phase='Implementation',eventDate=day,milestone=(datetime.date.today()+datetime.timedelta(days=10)).isoformat(),vendor='Synthetic Vendor',sizeReview=cid=='synthetic-account-15',stack='ERP',fact='Synthetic ERP project',sources=[dict(url=url,label='Synthetic source')],action='Synthetic discovery',question='Synthetic question?'))
posts=[dict(cid=cid,url=f'https://www.linkedin.com/posts/synthetic-{i}',fact='Synthetic Project Vendor project and System Analyst',published=None,priority=80,action='Synthetic discovery',title='Synthetic project') for i,cid in enumerate(ids[:22])]
plans=[dict(cid=cid,trigger='Synthetic hiring signal',entry='Discovery',offer='Synthetic ERP discovery',buyer='Synthetic Executive Two',role='CFO',question='Which needs are confirmed?',objection='Synthetic objection',gate='Verify need and authority',source=url,observed=day,route='Partner' if cid in {'synthetic-account-07','synthetic-account-17','synthetic-account-12'} else 'Direct',window='Discovery',priority=1,evidence='Synthetic fixture') for cid in ids[:22] if cid not in {'synthetic-account-07','synthetic-account-15'}]
reg=[dict(id=c['id'],name=c['n'],industry=c['ind'],seedSize=c['size'],companyResearchFields=len(prof.get(c['id'],{}).get('fields',{})),legacyContacts=0,reviewedContacts=len(ex.get(c['id'],[])),status='partial-evidence' if c['id'] in prof else 'unresearched') for c in cs]
un=[dict(id=c['id'],gaps=['Synthetic evidence required']) for c in reg if c['status']!='partial-evidence']
def write(p,obj): (root/p).write_text(json.dumps(obj,indent=2)+'\n')
def asset(p,g,obj): (root/p).write_text('window.'+g+' = '+json.dumps(obj,indent=2)+';\n')
write('data/companies.json',cs);write('data/mission-baseline.json',dict(name='Synthetic baseline',capturedFrom='test only',ids=ids));write('data/enrichment-register.json',dict(scope=len(cs),asOf=day,definition='Test only',accounts=reg));write('docs/FC_RESEARCH_BACKLOG.json',dict(asOf=day,stats=dict(scope=len(cs),partial=len(prof),remaining=len(un),queue=500,tiers={'1':500,'2':0,'3':0,'4':0}),priority500=ids[:500],unresearched=un));write('data/signals.curated.json',signals)
for name,glob,obj in [('account-research','ORACLE_INTEL_RESEARCH',dict(accounts=prof,signals=signals)),('executive-research','ORACLE_INTEL_EXECUTIVES',ex),('oracle-intel-intelligence','ORACLE_INTEL_INTELLIGENCE',dict(asOf=day,events=events)),('linkedin-intelligence','ORACLE_INTEL_LINKEDIN',dict(reviewed=day,coverageNote='Synthetic only',posts=posts)),('revenue-intelligence','ORACLE_INTEL_REVENUE_INTELLIGENCE',dict(asOf=day,plans=plans))]:
 write('data/'+name+'.json',obj);asset('data/'+name+'.js',glob,obj)
asset('data/field-intelligence.js','ORACLE_INTEL_FIELD',dict(locations={cid:dict(city='Dubai',district='Synthetic District',address=f'{i+1} Synthetic Road',source=url) for i,cid in enumerate(['synthetic-account-08','synthetic-account-22'])},events=[],networks=[],reviewed=day))
subprocess.run([sys.executable,'tools/build_data.py'],cwd=root,check=True)
