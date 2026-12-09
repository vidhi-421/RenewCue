$ErrorActionPreference = 'Stop'
$credentialPath = Join-Path $env:USERPROFILE '.supabase-renewcue-readonly'
if (!(Test-Path -LiteralPath $credentialPath)) { throw 'Enter the token in the private PowerShell prompt first.' }
$secure = Get-Content -LiteralPath $credentialPath -Raw | ConvertTo-SecureString
$handle = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $headers = @{Authorization='Bearer ' + [Runtime.InteropServices.Marshal]::PtrToStringBSTR($handle)}
  $queries = [ordered]@{
    columns="select * from information_schema.columns where table_schema='public' order by table_name,ordinal_position"
    constraints="select conrelid::regclass::text as relation,conname,pg_get_constraintdef(oid) as definition from pg_catalog.pg_constraint where connamespace='public'::regnamespace"
    indexes="select * from pg_catalog.pg_indexes where schemaname='public'"
    policies="select * from pg_catalog.pg_policies where schemaname='public'"
    tables="select tablename,rowsecurity from pg_catalog.pg_tables where schemaname='public'"
    grants="select * from information_schema.role_table_grants where table_schema='public'"
    column_grants="select * from information_schema.column_privileges where table_schema='public'"
    functions="select p.proname,pg_get_functiondef(p.oid) as definition from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f' and not exists(select 1 from pg_catalog.pg_depend d where d.objid=p.oid and d.deptype='e')"
    triggers="select c.relname,t.tgname,pg_get_triggerdef(t.oid) as definition from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid=t.tgrelid join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','auth') and not t.tgisinternal"
    extensions="select extname,extversion from pg_catalog.pg_extension"
    migration_table="select to_regclass('supabase_migrations.schema_migrations')::text as name"
  }
  $result = [ordered]@{}
  foreach ($name in $queries.Keys) {
    try {
      $result[$name] = Invoke-RestMethod -Method Post -Uri 'https://api.supabase.com/v1/projects/gjwlfmgxxlqvhmxadspl/database/query/read-only' -Headers $headers -ContentType 'application/json' -Body (@{query=$queries[$name]} | ConvertTo-Json) -TimeoutSec 45
      Write-Output "$name inspected"
    } catch {
      throw "Read-only inspection failed for $name. HTTP status: $([int]$_.Exception.Response.StatusCode). No credential details printed."
    }
  }
  $folder = Join-Path $PSScriptRoot '../.tmp-live-audit'
  New-Item -ItemType Directory -Force -Path $folder | Out-Null
  $result | ConvertTo-Json -Depth 40 | Set-Content -LiteralPath (Join-Path $folder 'schema.json')
  Write-Output 'Schema metadata saved to ignored .tmp-live-audit/schema.json. This is not a data backup or completed schema comparison.'
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($handle)
  $secure.Dispose()
  $headers = $null
}
