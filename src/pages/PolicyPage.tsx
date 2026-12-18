import { Link, Navigate, useParams } from 'react-router-dom';
import { Button } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import { useDocumentTitle } from '../hooks';
import { PageHero } from './PageHero';
import './pages.css';

function buildPolicies(email: string, hotline: string): Record<string, { title: string; sections: { h: string; p?: string; ul?: string[] }[] }> {
  return {
  'dieu-khoan': {
    title: 'Điều khoản dịch vụ',
    sections: [
      { h: '1. Đặt lịch hẹn', p: 'Khách hàng có thể đặt lịch qua website, hotline hoặc Fanpage. Lịch hẹn được xác nhận khi nhân viên Osaka Spa liên hệ lại qua điện thoại.' },
      {
        h: '2. Dời hoặc hủy lịch',
        ul: [
          'Hủy hoặc dời lịch miễn phí trước giờ hẹn tối thiểu 2 tiếng.',
          'Đến muộn quá 15 phút, lịch hẹn có thể bị rút ngắn thời gian hoặc chuyển sang khung giờ khác.',
          'Khách hàng không đến mà không báo trước 2 lần liên tiếp sẽ cần đặt cọc cho lần đặt lịch tiếp theo.',
        ],
      },
      { h: '3. Giá & thanh toán', p: 'Giá niêm yết đã bao gồm VAT. Ưu đãi nhóm (5% cho 2–3 khách, 10% từ 4 khách) không cộng dồn với chương trình khuyến mãi khác.' },
      { h: '4. Sức khỏe khách hàng', p: 'Vui lòng thông báo cho kỹ thuật viên nếu bạn đang mang thai, có bệnh lý tim mạch, huyết áp, da liễu hoặc chấn thương để được tư vấn liệu trình phù hợp.' },
      { h: '5. Tư trang cá nhân', p: 'Osaka Spa cung cấp tủ đồ có khóa. Chúng tôi không chịu trách nhiệm với tài sản có giá trị không được gửi tại quầy lễ tân.' },
    ],
  },
  'bao-mat': {
    title: 'Chính sách bảo mật',
    sections: [
      { h: '1. Thông tin thu thập', p: 'Họ tên, số điện thoại, email (không bắt buộc) và lịch sử sử dụng dịch vụ khi bạn đặt lịch hoặc yêu cầu tư vấn.' },
      {
        h: '2. Mục đích sử dụng',
        ul: ['Xác nhận, nhắc lịch và chăm sóc khách hàng sau liệu trình.', 'Thông báo chương trình ưu đãi (bạn có thể từ chối bất cứ lúc nào).', 'Cải thiện chất lượng dịch vụ.'],
      },
      { h: '3. Bảo mật dữ liệu', p: 'Osaka Spa cam kết không bán, trao đổi hay chia sẻ thông tin cá nhân của khách hàng cho bên thứ ba khi chưa được sự đồng ý.' },
      { h: '4. Quyền của khách hàng', p: `Bạn có quyền yêu cầu xem, chỉnh sửa hoặc xóa thông tin cá nhân bằng cách liên hệ ${email} hoặc hotline ${hotline}.` },
    ],
  },
};
}

export default function PolicyPage() {
  const { type = '' } = useParams();
  const { siteConfig } = useCatalog();
  const policy = buildPolicies(siteConfig.site.email, siteConfig.site.hotline)[type];
  useDocumentTitle(policy?.title ?? '');
  if (!policy) return <Navigate to="/404" replace />;
  return (
    <>
      <PageHero title={policy.title} image={siteConfig.pageBanners.services} crumbs={[{ label: policy.title }]} />
      <section className="page-section">
        <div className="container prose">
          {policy.sections.map((s) => (
            <div key={s.h}>
              <h2>{s.h}</h2>
              {s.p && <p>{s.p}</p>}
              {s.ul && (
                <ul>
                  {s.ul.map((li) => (
                    <li key={li}>{li}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
          <p style={{ marginTop: 30 }}>
            Xem thêm: <Link to={type === 'bao-mat' ? '/chinh-sach/dieu-khoan' : '/chinh-sach/bao-mat'}>{type === 'bao-mat' ? 'Điều khoản dịch vụ' : 'Chính sách bảo mật'}</Link>
          </p>
        </div>
      </section>
    </>
  );
}

export function NotFoundPage() {
  useDocumentTitle('Không tìm thấy trang');
  return (
    <div className="notfound">
      <p className="notfound__code gold-text">404</p>
      <h1 className="display gold-text section-title">Không tìm thấy trang</h1>
      <p>Trang bạn tìm có thể đã bị di chuyển hoặc không tồn tại.</p>
      <Button to="/">Về trang chủ</Button>
    </div>
  );
}
