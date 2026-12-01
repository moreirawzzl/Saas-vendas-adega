import {requireOwner} from '../../lib/operations';
import {labAllowed} from '../../lib/external-apis';
import {IntegrationForms} from './forms';
export const dynamic='force-dynamic';
export default async function Page(){const a=await requireOwner(),lab=labAllowed(a.tenantId);return <><div className="page-heading"><span className="eyebrow">SERVIÇOS EXTERNOS</span><h1>Integrações</h1><p>Consulta pública de empresas e laboratório de provedores comerciais.</p></div>{!lab&&<p className="notice">Pagamentos e frete de teste desativados. Exigem ambiente local e adega de teste autorizada.</p>}<IntegrationForms lab={lab}/></>}
