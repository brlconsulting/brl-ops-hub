import { ticketUrl } from '../utils/helpers';

const PRIORITY_DOT = {
  1: 'bg-gray-400',
  2: 'bg-blue-400',
  3: 'bg-orange-400',
  4: 'bg-red-500',
};

function cellBg(count) {
  if (count === 0) return '';
  if (count === 1) return 'bg-blue-50';
  if (count <= 3)  return 'bg-yellow-50';
  if (count <= 6)  return 'bg-orange-50';
  return 'bg-red-50';
}

function countBadge(count) {
  if (count <= 3)  return 'bg-blue-100 text-blue-700';
  if (count <= 6)  return 'bg-yellow-100 text-yellow-700';
  if (count <= 10) return 'bg-orange-100 text-orange-700';
  return 'bg-red-100 text-red-700';
}

export default function CompanyMatrixPanel({ tickets, projectTickets = [], agents, domain }) {
  const seen = new Set();
  const all = [...tickets, ...projectTickets].filter(t => {
    if (seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });

  if (all.length === 0) return null;

  // Resolve company_id → name a partir dos tickets que têm o objeto company embutido
  // (fetchProjectTickets usa a search API que não suporta include=company)
  const companyIdMap = new Map();
  for (const t of all) {
    if (t.company_id && t.company?.name) {
      companyIdMap.set(t.company_id, t.company.name);
    }
  }

  // Mapa agentId → nome
  const agentMap = new Map(agents.map(a => [a.id, a.contact?.name?.split(' ')[0] || `Agente ${a.id}`]));

  // Lista de agentes que têm pelo menos 1 ticket
  const agentIds = [...new Set(all.map(t => t.responder_id).filter(Boolean))];
  agentIds.sort((a, b) => (agentMap.get(a) || '').localeCompare(agentMap.get(b) || '', 'pt-BR'));

  // Lista de empresas únicas, ordenadas por nº de tickets desc
  const companyCount = {};
  for (const t of all) {
    const key = t.company?.name || '__sem__';
    companyCount[key] = (companyCount[key] || 0) + 1;
  }
  const companies = Object.keys(companyCount)
    .filter(k => k !== '__sem__')
    .sort((a, b) => companyCount[b] - companyCount[a]);
  const hasSemEmpresa = companyCount['__sem__'] > 0;
  const allCompanies = [...companies, ...(hasSemEmpresa ? ['__sem__'] : [])];

  // Monta matriz: matrix[agentKey][companyKey] = [tickets...]
  // agentKey: agentId ou '__sem_agente__'
  const matrix = {};
  for (const t of all) {
    const agKey = t.responder_id ?? '__sem_agente__';
    const coKey = t.company?.name || companyIdMap.get(t.company_id) || '__sem__';
    if (!matrix[agKey]) matrix[agKey] = {};
    if (!matrix[agKey][coKey]) matrix[agKey][coKey] = [];
    matrix[agKey][coKey].push(t);
  }

  const rows = [...agentIds, ...(matrix['__sem_agente__'] ? ['__sem_agente__'] : [])];

  // Totais por empresa (coluna)
  const colTotals = {};
  for (const co of allCompanies) {
    colTotals[co] = rows.reduce((s, ag) => s + (matrix[ag]?.[co]?.length || 0), 0);
  }

  return (
    <div className="bg-white rounded-xl shadow-sm p-5">
      <h2 className="text-base font-bold text-gray-700 mb-4 flex items-center gap-2">
        <span>📊</span> Consultor × Empresa
        <span className="text-xs font-normal bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full ml-1">
          {all.length} tickets
        </span>
      </h2>

      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="text-xs border-collapse" style={{ minWidth: `${200 + allCompanies.length * 130 + 64}px` }}>

          {/* cabeçalho */}
          <thead>
            <tr className="bg-gray-50 border-b-2 border-gray-200">
              <th className="sticky left-0 z-20 bg-gray-50 text-left py-2.5 px-3 font-semibold text-gray-600
                             min-w-[160px] border-r border-gray-200">
                Consultor \ Cliente
              </th>
              {allCompanies.map(co => (
                <th key={co}
                  className="py-2 px-2 text-center font-semibold text-gray-600 max-w-[130px] whitespace-normal leading-tight border-r border-gray-100">
                  {co === '__sem__' ? 'Sem empresa' : co}
                  {colTotals[co] > 0 && (
                    <div className={`mt-0.5 mx-auto w-fit px-1.5 py-0 rounded-full text-[10px] font-bold ${countBadge(colTotals[co])}`}>
                      {colTotals[co]}
                    </div>
                  )}
                </th>
              ))}
              <th className="py-2.5 px-3 text-center font-bold text-gray-700 bg-gray-100
                             border-l border-gray-200 min-w-[48px] sticky right-0 z-20">
                Total
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.map((agKey, rowIdx) => {
              const agName = agKey === '__sem_agente__'
                ? 'Sem agente'
                : agentMap.get(agKey) || `Agente ${agKey}`;
              const rowTotal = allCompanies.reduce((s, co) => s + (matrix[agKey]?.[co]?.length || 0), 0);

              return (
                <tr key={agKey}
                  className={`border-b border-gray-100 ${rowIdx % 2 === 1 ? 'bg-gray-50/30' : 'bg-white'}`}>

                  {/* nome do agente */}
                  <td className={`sticky left-0 z-10 py-2 px-3 font-semibold text-gray-700
                                  border-r border-gray-200 align-top
                                  ${rowIdx % 2 === 1 ? 'bg-gray-50/80' : 'bg-white'}`}>
                    {agName}
                  </td>

                  {/* células */}
                  {allCompanies.map(co => {
                    const cell = matrix[agKey]?.[co] || [];
                    return (
                      <td key={co}
                        className={`py-1.5 px-1.5 align-top border-r border-gray-100
                          ${cellBg(cell.length)}`}>
                        {cell.length > 0 && (
                          <div className="flex flex-col gap-0.5">
                            {cell.map(t => (
                              <a
                                key={t.id}
                                href={ticketUrl(domain, t.id)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={t.subject}
                                className="flex items-start gap-1 group hover:bg-white/80 rounded px-1 py-0.5 transition-colors"
                              >
                                <span className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${PRIORITY_DOT[t.priority] || 'bg-gray-300'}`} />
                                <span className="text-blue-700 group-hover:text-blue-900 group-hover:underline leading-tight">
                                  <span className="font-mono text-gray-400 mr-0.5">{t.id}</span>
                                  {' - '}
                                  <span className="line-clamp-2">{t.subject}</span>
                                </span>
                              </a>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}

                  {/* total da linha */}
                  <td className="py-2 px-3 text-center font-bold text-gray-700 bg-gray-50
                                 border-l border-gray-200 sticky right-0 z-10 align-middle">
                    <span className={`px-1.5 py-0.5 rounded-full text-[11px] ${countBadge(rowTotal)}`}>
                      {rowTotal}
                    </span>
                  </td>
                </tr>
              );
            })}

            {/* linha de totais */}
            <tr className="border-t-2 border-gray-300 bg-gray-100 font-semibold">
              <td className="sticky left-0 z-10 bg-gray-100 py-2.5 px-3 text-gray-600 border-r border-gray-200">
                TOTAL
              </td>
              {allCompanies.map(co => (
                <td key={co} className="py-2.5 px-2 text-center text-gray-700 border-r border-gray-200">
                  {colTotals[co] > 0
                    ? <span className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${countBadge(colTotals[co])}`}>{colTotals[co]}</span>
                    : <span className="text-gray-300">—</span>
                  }
                </td>
              ))}
              <td className="py-2.5 px-3 text-center font-bold text-gray-900 bg-gray-200
                             border-l border-gray-300 sticky right-0 z-10">
                {all.length}
              </td>
            </tr>
          </tbody>

        </table>
      </div>
    </div>
  );
}
